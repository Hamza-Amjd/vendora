/**
 * The campaigns pricing engine. Pure and synchronous — no mongoose, no
 * `Date.now()`, no I/O of any kind. Everything it needs comes in through
 * `EngineInput`; everything it produces goes out through `EngineResult`.
 * That's what makes it cheap to call from checkout, manual orders, the
 * cart-quote endpoint and the admin simulator alike, and cheap to test
 * (see scripts/check-campaign-engine.ts).
 *
 * Three stacking stages run in order, each working on the subtotal left by
 * the one before it:
 *   1. product  — product_discount, volume, bxgy, gift. A cart "unit" can
 *      be discounted by at most one campaign; campaigns consume units from
 *      a shared pool as they apply, in priority order.
 *   2. order    — order_discount, applied to the post-product subtotal and
 *      spread back across lines proportionally (`allocate`).
 *   3. shipping — free_shipping. Only the single best-saving campaign
 *      applies; it's measured on the post-discount subtotal.
 * A `combinesWith` check (both directions) gates every campaign against
 * everything already accepted in this pass, regardless of stage.
 */
import type {
  CompiledCampaign,
  EngineInput,
  EngineLine,
  EngineResult,
  Minor,
  RejectReason,
  Targets,
} from "./types";
import { matchesTargets } from "./types";

/**
 * Split `total` across `weights` proportionally, using the largest-remainder
 * method so the parts sum to exactly `total` (no rounding drift) even when
 * `total` doesn't divide evenly across the weights.
 */
export function allocate(total: Minor, weights: Minor[]): Minor[] {
  if (weights.length === 0) return [];
  if (total <= 0) return weights.map(() => 0);

  const clamped = weights.map((w) => Math.max(0, w));
  const sumWeights = clamped.reduce((a, b) => a + b, 0);
  if (sumWeights <= 0) return weights.map(() => 0);

  const raw = clamped.map((w) => (total * w) / sumWeights);
  const floors = raw.map(Math.floor);
  const allocated = floors.reduce((a, b) => a + b, 0);
  let remainder = Math.round(total - allocated);

  const byFraction = raw
    .map((r, i) => ({ frac: r - Math.floor(r), i }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);

  const result = [...floors];
  let k = 0;
  while (remainder > 0 && byFraction.length > 0) {
    result[byFraction[k % byFraction.length].i] += 1;
    remainder--;
    k++;
  }
  return result;
}

function cartBase(lines: EngineInput["lines"]): { subtotal: Minor; quantity: number } {
  let subtotal = 0;
  let quantity = 0;
  for (const l of lines) {
    subtotal += l.unitPrice * l.quantity;
    quantity += l.quantity;
  }
  return { subtotal, quantity };
}

/**
 * Schedule, trigger, usage-limit and customer-condition gate. Threshold
 * (`minSubtotal`/`minQuantity`) is deliberately NOT checked here — it's
 * stage-specific (it's measured against the subtotal *at the point that
 * stage runs*, which changes across passes as earlier stages discount the
 * cart) so each stage checks it itself and can emit a `progress` entry.
 */
function passesGate(
  c: CompiledCampaign,
  input: EngineInput
): { ok: true } | { ok: false; reason: RejectReason } {
  if (c.startsAt !== null && input.now < c.startsAt) return { ok: false, reason: "not_started" };
  if (c.endsAt !== null && input.now > c.endsAt) return { ok: false, reason: "expired" };

  if (c.trigger === "code" && !input.codes.has(c.id)) return { ok: false, reason: "not_found" };

  const usage = input.usage.get(c.id);
  if (c.limits.totalUses > 0 && (usage?.total ?? 0) >= c.limits.totalUses) {
    return { ok: false, reason: "usage_limit" };
  }
  if (c.limits.perCustomer > 0 && (usage?.mine ?? 0) >= c.limits.perCustomer) {
    return { ok: false, reason: "customer_limit" };
  }

  if (c.customer === "first_order") {
    if (input.customer.emailKey === null) return { ok: false, reason: "requires_email" };
    if (input.customer.hasPriorOrder !== false) return { ok: false, reason: "first_order_only" };
  } else if (c.customer === "returning") {
    if (input.customer.emailKey === null) return { ok: false, reason: "requires_email" };
    if (input.customer.hasPriorOrder !== true) return { ok: false, reason: "returning_only" };
  }

  return { ok: true };
}

type PassResult = {
  lines: EngineResult["lines"];
  gifts: EngineResult["gifts"];
  applied: EngineResult["applied"];
  progress: EngineResult["progress"];
  shipping: EngineResult["shipping"];
  productDiscount: Minor;
  orderDiscount: Minor;
  giftValue: Minor;
  /** Merchandise saving (product + order + gift value) this pass achieves — used to compare passes. */
  merchandiseSaving: Minor;
  /** Shipping saving vs the cheapest configured rate — used to compare passes. */
  shippingSaving: Minor;
};

type Pool = { key: string; unitPrice: Minor; qty: number };

/** Lines matching `targets` with at least one unit still unclaimed, sorted by unit price. */
function matchingPool(
  lines: EngineLine[],
  remaining: Map<string, number>,
  targets: Targets,
  order: "asc" | "desc"
): Pool[] {
  const pool = lines
    .filter((l) => matchesTargets(targets, l) && (remaining.get(l.key) ?? 0) > 0)
    .map((l) => ({ key: l.key, unitPrice: l.unitPrice, qty: remaining.get(l.key) ?? 0 }));
  pool.sort((a, b) => (order === "desc" ? b.unitPrice - a.unitPrice : a.unitPrice - b.unitPrice));
  return pool;
}

/** Greedily take `qty` units from `pool` without mutating it. Null if the pool can't supply `qty`. */
function takeFromPool(pool: Pool[], qty: number): { key: string; count: number }[] | null {
  const taken: { key: string; count: number }[] = [];
  let remaining = qty;
  for (const p of pool) {
    if (remaining <= 0) break;
    const count = Math.min(p.qty, remaining);
    if (count > 0) {
      taken.push({ key: p.key, count });
      remaining -= count;
    }
  }
  return remaining > 0 ? null : taken;
}

/**
 * Run one combination pass over `candidates` (already gate-filtered).
 * `codesFirst` controls tie-break order only — see evaluate() below.
 */
function runPass(input: EngineInput, candidates: CompiledCampaign[], codesFirst: boolean): PassResult {
  const base = cartBase(input.lines);
  const linesByKey = new Map(input.lines.map((l) => [l.key, l]));

  const order = [...candidates].sort((a, b) => {
    if (codesFirst) {
      const aCode = a.trigger === "code" ? 0 : 1;
      const bCode = b.trigger === "code" ? 0 : 1;
      if (aCode !== bCode) return aCode - bCode;
    }
    if (b.priority !== a.priority) return b.priority - a.priority;
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const applied: EngineResult["applied"] = [];
  const progress: EngineResult["progress"] = [];
  const gifts: EngineResult["gifts"] = [];

  // A campaign already in `applied` blocks a candidate whose class it
  // doesn't combine with, and vice versa — checked in both directions so
  // neither side can force a stack the other opted out of.
  const compatibleWithApplied = (c: CompiledCampaign) =>
    applied.every((a) => {
      const prior = input.campaigns.find((x) => x.id === a.campaignId);
      return prior ? prior.combinesWith[c.cls] && c.combinesWith[prior.cls] : true;
    });

  // ===================================================================
  // Stage 1 — product class: product_discount, volume, bxgy, gift.
  // A unit can be discounted by at most one campaign, so campaigns
  // consume units from a shared pool as they apply.
  // ===================================================================
  const remaining = new Map(input.lines.map((l) => [l.key, l.quantity]));
  const lineDiscount = new Map(input.lines.map((l) => [l.key, 0]));
  let productDiscount = 0;
  let giftValue = 0;

  for (const c of order) {
    if (c.cls !== "product") continue;
    if (!compatibleWithApplied(c)) continue;
    if (base.subtotal < c.minSubtotal) {
      progress.push({
        campaignId: c.id,
        kind: "subtotal",
        current: base.subtotal,
        threshold: c.minSubtotal,
        remaining: c.minSubtotal - base.subtotal,
      });
      continue;
    }
    if (base.quantity < c.minQuantity) {
      progress.push({
        campaignId: c.id,
        kind: "quantity",
        current: base.quantity,
        threshold: c.minQuantity,
        remaining: c.minQuantity - base.quantity,
      });
      continue;
    }

    if (c.benefit.type === "product_discount") {
      const benefit = c.benefit;
      const matched = matchingPool(input.lines, remaining, c.targets, "asc");
      if (matched.length === 0) continue;

      const perLine = matched.map((m) => {
        const perUnit = benefit.kind === "percent" ? Math.round((m.unitPrice * benefit.value) / 100) : Math.min(m.unitPrice, benefit.value);
        return { key: m.key, amount: perUnit * m.qty };
      });
      let total = perLine.reduce((s, p) => s + p.amount, 0);
      if (benefit.maxAmount > 0 && total > benefit.maxAmount) {
        const capped = allocate(benefit.maxAmount, perLine.map((p) => p.amount));
        perLine.forEach((p, i) => (p.amount = capped[i]));
        total = benefit.maxAmount;
      }
      if (total <= 0) continue;

      for (const p of perLine) {
        lineDiscount.set(p.key, (lineDiscount.get(p.key) ?? 0) + p.amount);
        remaining.set(p.key, 0);
      }
      productDiscount += total;
      const resolved = input.codes.get(c.id);
      applied.push({ campaignId: c.id, title: c.title, type: c.type, cls: "product", code: resolved?.code, codeId: resolved?.codeId, amount: total, shippingDiscount: 0 });
    } else if (c.benefit.type === "volume") {
      const benefit = c.benefit;
      const matched = matchingPool(input.lines, remaining, c.targets, "asc");
      const matchedQty = matched.reduce((s, m) => s + m.qty, 0);
      const tiers = benefit.tiers;
      const reached = [...tiers].reverse().find((t) => matchedQty >= t.minQty);

      if (!reached) {
        if (tiers.length) {
          progress.push({
            campaignId: c.id,
            kind: "quantity",
            current: matchedQty,
            threshold: tiers[0].minQty,
            remaining: tiers[0].minQty - matchedQty,
          });
        }
        continue;
      }

      let total = 0;
      for (const m of matched) {
        const perUnit = reached.kind === "percent" ? Math.round((m.unitPrice * reached.value) / 100) : Math.min(m.unitPrice, reached.value);
        const amount = perUnit * m.qty;
        lineDiscount.set(m.key, (lineDiscount.get(m.key) ?? 0) + amount);
        remaining.set(m.key, 0);
        total += amount;
      }
      productDiscount += total;
      const resolved = input.codes.get(c.id);
      applied.push({ campaignId: c.id, title: c.title, type: c.type, cls: "product", code: resolved?.code, codeId: resolved?.codeId, amount: total, shippingDiscount: 0 });

      const next = tiers.find((t) => t.minQty > matchedQty);
      if (next) {
        progress.push({ campaignId: c.id, kind: "quantity", current: matchedQty, threshold: next.minQty, remaining: next.minQty - matchedQty });
      }
    } else if (c.benefit.type === "bxgy") {
      const benefit = c.benefit;
      const maxReps = benefit.maxApplications > 0 ? benefit.maxApplications : Infinity;
      let applications = 0;
      let total = 0;

      while (applications < maxReps) {
        const buyPool = matchingPool(input.lines, remaining, benefit.buy, "desc");
        const buyTaken = takeFromPool(buyPool, benefit.buyQty);
        if (!buyTaken) break;
        for (const t of buyTaken) remaining.set(t.key, (remaining.get(t.key) ?? 0) - t.count);

        const getPool = matchingPool(input.lines, remaining, benefit.get, "asc");
        const getTaken = takeFromPool(getPool, benefit.getQty);
        if (!getTaken) {
          for (const t of buyTaken) remaining.set(t.key, (remaining.get(t.key) ?? 0) + t.count); // rollback
          break;
        }
        for (const t of getTaken) {
          remaining.set(t.key, (remaining.get(t.key) ?? 0) - t.count);
          const line = linesByKey.get(t.key)!;
          const perUnit = benefit.kind === "percent" ? Math.round((line.unitPrice * Math.min(100, benefit.value)) / 100) : Math.min(line.unitPrice, benefit.value);
          const amount = perUnit * t.count;
          lineDiscount.set(t.key, (lineDiscount.get(t.key) ?? 0) + amount);
          total += amount;
        }
        applications++;
      }

      if (applications > 0) {
        productDiscount += total;
        const resolved = input.codes.get(c.id);
        applied.push({ campaignId: c.id, title: c.title, type: c.type, cls: "product", code: resolved?.code, codeId: resolved?.codeId, amount: total, shippingDiscount: 0 });
      } else {
        // Combined buy+get pool, as a rough "how many more items" signal —
        // see docs/campaigns.md for why this is an approximation, not an
        // exact predictor of the next application.
        const pool = new Set([...matchingPool(input.lines, remaining, benefit.buy, "desc"), ...matchingPool(input.lines, remaining, benefit.get, "asc")].map((p) => p.key));
        let available = 0;
        for (const key of pool) available += remaining.get(key) ?? 0;
        const needed = benefit.buyQty + benefit.getQty;
        if (available < needed) {
          progress.push({ campaignId: c.id, kind: "quantity", current: available, threshold: needed, remaining: needed - available });
        }
      }
    } else if (c.benefit.type === "gift") {
      const benefit = c.benefit;
      const giftInfo = input.giftProducts.get(benefit.productId);
      if (!giftInfo || !giftInfo.available) continue;
      if (benefit.requireStock && giftInfo.stock < benefit.quantity) continue;

      gifts.push({ campaignId: c.id, productId: benefit.productId, title: giftInfo.title, unitPrice: giftInfo.unitPrice, quantity: benefit.quantity, size: benefit.size });
      giftValue += giftInfo.unitPrice * benefit.quantity;
      const resolved = input.codes.get(c.id);
      applied.push({ campaignId: c.id, title: c.title, type: c.type, cls: "product", code: resolved?.code, codeId: resolved?.codeId, amount: 0, shippingDiscount: 0 });
    }
  }

  // ===================================================================
  // Stage 2 — order class: order_discount, on the post-product subtotal,
  // spread back across lines proportional to their remaining net value.
  // ===================================================================
  let orderBase = base.subtotal - productDiscount;
  let orderDiscount = 0;

  for (const c of order) {
    if (c.cls !== "order" || c.benefit.type !== "order_discount") continue;
    if (!compatibleWithApplied(c)) continue;
    const benefit = c.benefit;
    const baseForThis = orderBase;

    if (baseForThis < c.minSubtotal) {
      progress.push({ campaignId: c.id, kind: "subtotal", current: baseForThis, threshold: c.minSubtotal, remaining: c.minSubtotal - baseForThis });
      continue;
    }
    if (base.quantity < c.minQuantity) {
      progress.push({ campaignId: c.id, kind: "quantity", current: base.quantity, threshold: c.minQuantity, remaining: c.minQuantity - base.quantity });
      continue;
    }

    let value = benefit.value;
    if (benefit.tiers.length > 0) {
      const reached = [...benefit.tiers].reverse().find((t) => baseForThis >= t.min);
      if (!reached) {
        progress.push({ campaignId: c.id, kind: "subtotal", current: baseForThis, threshold: benefit.tiers[0].min, remaining: benefit.tiers[0].min - baseForThis });
        continue;
      }
      value = reached.value;
      const next = benefit.tiers.find((t) => t.min > baseForThis);
      if (next) progress.push({ campaignId: c.id, kind: "subtotal", current: baseForThis, threshold: next.min, remaining: next.min - baseForThis });
    }

    let amt = benefit.kind === "percent" ? Math.round((baseForThis * value) / 100) : Math.min(baseForThis, value);
    if (benefit.maxAmount > 0) amt = Math.min(amt, benefit.maxAmount);
    if (amt <= 0) continue;

    const weights = input.lines.map((l) => l.unitPrice * l.quantity - (lineDiscount.get(l.key) ?? 0));
    const parts = allocate(amt, weights);
    input.lines.forEach((l, i) => lineDiscount.set(l.key, (lineDiscount.get(l.key) ?? 0) + parts[i]));

    orderBase -= amt;
    orderDiscount += amt;
    const resolved = input.codes.get(c.id);
    applied.push({ campaignId: c.id, title: c.title, type: c.type, cls: "order", code: resolved?.code, codeId: resolved?.codeId, amount: amt, shippingDiscount: 0 });
  }

  const lines: EngineResult["lines"] = input.lines.map((l) => ({
    key: l.key,
    discount: lineDiscount.get(l.key) ?? 0,
    allocations: [], // per-campaign line attribution isn't surfaced yet — totals above are authoritative
  }));

  // ===================================================================
  // Stage 3 — shipping class: at most one campaign wins, whichever saves
  // the customer more on the cheapest configured rate, measured against
  // the subtotal after the two stages above.
  // ===================================================================
  const postDiscountSubtotal = orderBase;
  const cheapestOriginal = input.shippingRates.length ? Math.min(...input.shippingRates.map((r) => r.amount)) : 0;

  let bestShipping: { campaign: CompiledCampaign; saving: Minor; rates: EngineResult["shipping"] } | null = null;

  for (const c of order) {
    if (c.cls !== "shipping") continue;
    if (!compatibleWithApplied(c)) continue;
    if (postDiscountSubtotal < c.minSubtotal) {
      progress.push({
        campaignId: c.id,
        kind: "subtotal",
        current: postDiscountSubtotal,
        threshold: c.minSubtotal,
        remaining: c.minSubtotal - postDiscountSubtotal,
      });
      continue;
    }
    if (c.benefit.type !== "free_shipping") continue;
    const benefit = c.benefit;

    const rates: EngineResult["shipping"] = input.shippingRates.map((r) => {
      let amount = r.amount;
      if (benefit.mode === "free") amount = 0;
      else if (benefit.mode === "flat") amount = Math.max(0, r.amount - benefit.value);
      else if (benefit.mode === "percent") {
        const pct = Math.min(100, Math.max(0, benefit.value));
        amount = Math.round(r.amount * (1 - pct / 100));
      }
      return { label: r.label, original: r.amount, amount };
    });
    const cheapestNew = rates.length ? Math.min(...rates.map((r) => r.amount)) : 0;
    const saving = cheapestOriginal - cheapestNew;

    if (saving > 0 && (!bestShipping || saving > bestShipping.saving)) {
      bestShipping = { campaign: c, saving, rates };
    }
  }

  let shippingSaving = 0;
  let shipping: EngineResult["shipping"] = input.shippingRates.map((r) => ({
    label: r.label,
    original: r.amount,
    amount: r.amount,
  }));

  if (bestShipping) {
    const resolved = input.codes.get(bestShipping.campaign.id);
    applied.push({
      campaignId: bestShipping.campaign.id,
      title: bestShipping.campaign.title,
      type: bestShipping.campaign.type,
      cls: "shipping",
      code: resolved?.code,
      codeId: resolved?.codeId,
      amount: 0,
      shippingDiscount: bestShipping.saving,
    });
    shipping = bestShipping.rates;
    shippingSaving = bestShipping.saving;
  }

  return {
    lines,
    gifts,
    applied,
    progress,
    shipping,
    productDiscount,
    orderDiscount,
    giftValue,
    merchandiseSaving: productDiscount + orderDiscount + giftValue,
    shippingSaving,
  };
}

export function evaluate(input: EngineInput): EngineResult {
  const base = cartBase(input.lines);
  const rejectedCodes: EngineResult["rejectedCodes"] = [];
  const emailProgress: EngineResult["progress"] = [];

  const eligible: CompiledCampaign[] = [];
  for (const c of input.campaigns) {
    const gate = passesGate(c, input);
    if (gate.ok) {
      eligible.push(c);
      continue;
    }
    const resolvedCode = input.codes.get(c.id)?.code;
    if (resolvedCode) rejectedCodes.push({ code: resolvedCode, reason: gate.reason });
    else if (gate.reason === "requires_email" && c.customer === "first_order") {
      emailProgress.push({ campaignId: c.id, kind: "email", current: 0, threshold: 1, remaining: 1 });
    }
  }

  const hasCodeCampaign = eligible.some((c) => c.trigger === "code");

  const passA = runPass(input, eligible, true);
  if (!hasCodeCampaign) {
    return finish(input, base, passA, rejectedCodes, emailProgress);
  }

  const automaticOnly = eligible.filter((c) => c.trigger === "automatic");
  const passB = runPass(input, automaticOnly, false);

  const savingA = passA.merchandiseSaving + passA.shippingSaving;
  const savingB = passB.merchandiseSaving + passB.shippingSaving;

  if (savingB > savingA) {
    // The code(s) in pass A didn't beat going without them — report them
    // as such rather than silently dropping them.
    for (const c of eligible) {
      if (c.trigger !== "code") continue;
      const wasApplied = passA.applied.some((a) => a.campaignId === c.id);
      if (wasApplied) {
        const code = input.codes.get(c.id)?.code;
        if (code) rejectedCodes.push({ code, reason: "better_offer_applied" });
      }
    }
    return finish(input, base, passB, rejectedCodes, emailProgress);
  }

  return finish(input, base, passA, rejectedCodes, emailProgress);
}

function finish(
  input: EngineInput,
  base: { subtotal: Minor; quantity: number },
  pass: PassResult,
  rejectedCodes: EngineResult["rejectedCodes"],
  emailProgress: EngineResult["progress"]
): EngineResult {
  const merchandiseDiscount = pass.productDiscount + pass.orderDiscount;
  const cheapestShipping = pass.shipping.length ? Math.min(...pass.shipping.map((r) => r.amount)) : null;
  const totalBeforeTax = base.subtotal - merchandiseDiscount + pass.giftValue * 0 + (cheapestShipping ?? 0);
  // (giftValue is informational — gifts are free, so they add $0 to the payable total.)

  return {
    lines: pass.lines,
    gifts: pass.gifts,
    applied: pass.applied,
    rejectedCodes,
    progress: [...emailProgress, ...pass.progress],
    shipping: pass.shipping,
    totals: {
      subtotal: base.subtotal,
      productDiscount: pass.productDiscount,
      orderDiscount: pass.orderDiscount,
      giftValue: pass.giftValue,
      merchandiseDiscount,
      cheapestShipping,
      totalBeforeTax,
    },
  };
}
