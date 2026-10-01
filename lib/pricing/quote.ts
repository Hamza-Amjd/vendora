/**
 * Orchestrates one cart pricing pass: re-price from the DB, load live
 * campaigns, gather only the customer/usage data the loaded campaigns
 * actually need, run the pure engine, and render customer-facing
 * messages. Used by /api/cart/quote, server-mode checkout, server-mode
 * manual orders and the admin simulator — one code path, so those four
 * callers can never disagree about what a cart is worth.
 */
import mongoose from "mongoose";
import { fromMinorUnits, formatMoney, toMinorUnits } from "@/lib/currency";
import type { StoreConfig } from "@/lib/store-config";
import type { TenantModels } from "@/lib/tenant-db";
import { priorOrderFilter, normalizeEmailKey } from "@/lib/campaigns/identity";
import { getCompiledCampaigns } from "@/lib/campaigns/cache";
import { builtinThresholdCampaign } from "@/lib/campaigns/compile";
import { evaluate } from "@/lib/campaigns/engine";
import { resolveCodes } from "@/lib/campaigns/codes";
import type { CompiledCampaign, EngineInput, EngineResult, Minor } from "@/lib/campaigns/types";
import { decimal, repriceCart, type InvalidLine, type RepriceItemInput, type RepricedLine, type StockWarning } from "./reprice";

export type QuoteLine = RepricedLine & { discount: Minor; allocations: { campaignId: string; amount: Minor }[] };

export type QuoteProgress = EngineResult["progress"][number] & { message: string };

export type Quote = {
  lines: QuoteLine[];
  invalid: InvalidLine[];
  stockWarnings: StockWarning[];
  gifts: EngineResult["gifts"];
  applied: EngineResult["applied"];
  rejectedCodes: EngineResult["rejectedCodes"];
  progress: QuoteProgress[];
  shipping: EngineResult["shipping"];
  totals: EngineResult["totals"];
  customer: { emailKey: string | null; hasPriorOrder: boolean | null };
  currency: string;
};

export type QuoteCtx = {
  tenant: { slug: string };
  models: Pick<TenantModels, "Product" | "Order" | "Campaign" | "CampaignCode">;
};

export type QuoteOptions = {
  /** Bypass the campaign cache — checkout and manual orders always pass this. */
  fresh?: boolean;
  /** Include draft/paused campaigns — the admin simulator only. Implies fresh. */
  includeDrafts?: boolean;
  /** A not-yet-saved (or edited) campaign to test alongside the live ones — the admin simulator only. */
  extraCampaign?: CompiledCampaign;
};

async function loadCampaigns(ctx: QuoteCtx, config: StoreConfig, opts: QuoteOptions): Promise<CompiledCampaign[]> {
  const currency = config.region.currency;
  const docs = await getCompiledCampaigns(ctx, currency, { fresh: opts.fresh, includeDrafts: opts.includeDrafts });

  const byId = new Map(docs.map((c) => [c.id, c]));
  const builtin = builtinThresholdCampaign(config);
  if (builtin) byId.set(builtin.id, builtin);
  if (opts.extraCampaign) byId.set(opts.extraCampaign.id, opts.extraCampaign);

  return Array.from(byId.values());
}

async function loadHasPriorOrder(
  ctx: QuoteCtx,
  campaigns: CompiledCampaign[],
  emailKey: string | null
): Promise<boolean | null> {
  if (!emailKey) return null;
  const needsCustomerHistory = campaigns.some((c) => c.customer !== "all");
  if (!needsCustomerHistory) return null;

  const existing = await ctx.models.Order.exists(priorOrderFilter(emailKey));
  return Boolean(existing);
}

/** campaignId -> { total, mine } for every campaign that has a usage limit set. Everything else is skipped — most carts touch zero limited campaigns. */
async function loadUsage(
  ctx: QuoteCtx,
  campaigns: CompiledCampaign[],
  emailKey: string | null
): Promise<Map<string, { total: number; mine: number }>> {
  const limited = campaigns.filter((c) => c.limits.totalUses > 0 || c.limits.perCustomer > 0);
  const usage = new Map<string, { total: number; mine: number }>();
  const validIds = limited.map((c) => c.id).filter((id) => mongoose.Types.ObjectId.isValid(id));
  if (validIds.length === 0) return usage;

  const objectIds = validIds.map((id) => new mongoose.Types.ObjectId(id));
  const rows = await ctx.models.Order.aggregate([
    {
      $match: {
        status: { $ne: "Cancelled" },
        paymentStatus: { $nin: ["Failed", "Refunded"] },
        "appliedCampaigns.campaign": { $in: objectIds },
      },
    },
    { $unwind: "$appliedCampaigns" },
    { $match: { "appliedCampaigns.campaign": { $in: objectIds } } },
    {
      $group: {
        _id: { campaign: "$appliedCampaigns.campaign", email: "$customerEmailKey" },
        count: { $sum: 1 },
      },
    },
  ]);

  for (const row of rows) {
    const id = String(row._id.campaign);
    const entry = usage.get(id) || { total: 0, mine: 0 };
    entry.total += row.count;
    if (emailKey && row._id.email === emailKey) entry.mine += row.count;
    usage.set(id, entry);
  }
  return usage;
}

/** productId -> gift line data, loaded only for campaigns actually offering a gift — most carts touch zero. */
async function loadGiftProducts(
  ctx: QuoteCtx,
  campaigns: CompiledCampaign[],
  currency: string
): Promise<EngineInput["giftProducts"]> {
  const giftProductIds = campaigns.flatMap((c) => (c.benefit.type === "gift" ? [c.benefit.productId] : []));
  const unique = Array.from(new Set(giftProductIds)).filter((id) => id && mongoose.Types.ObjectId.isValid(id));
  const map: EngineInput["giftProducts"] = new Map();
  if (unique.length === 0) return map;

  const products = await ctx.models.Product.find({ _id: { $in: unique } })
    .select("title price stock archivedAt")
    .lean<any[]>();
  for (const p of products) {
    map.set(String(p._id), {
      title: p.title,
      unitPrice: Math.max(0, toMinorUnits(decimal(p.price), currency)),
      available: !p.archivedAt,
      stock: Number(p.stock) || 0,
    });
  }
  return map;
}

function progressMessage(p: EngineResult["progress"][number], title: string, region: StoreConfig["region"]): string {
  switch (p.kind) {
    case "subtotal":
      return `Add ${formatMoney(fromMinorUnits(p.remaining, region.currency), region)} more to unlock ${title}`;
    case "quantity":
      return `Add ${p.remaining} more item${p.remaining === 1 ? "" : "s"} to unlock ${title}`;
    case "email":
      return `Enter your email to see if you qualify for ${title}`;
  }
}

export async function buildQuote(
  ctx: QuoteCtx,
  config: StoreConfig,
  input: { items: RepriceItemInput[]; email?: string; codes?: string[] },
  opts: QuoteOptions = {}
): Promise<Quote> {
  const currency = config.region.currency;
  const effectiveOpts = opts.includeDrafts ? { ...opts, fresh: true } : opts;

  const [reprice, campaigns] = await Promise.all([
    repriceCart(ctx.models.Product, input.items, currency),
    loadCampaigns(ctx, config, effectiveOpts),
  ]);

  const emailKey = normalizeEmailKey(input.email);
  const [hasPriorOrder, usage, giftProducts, codeResolution] = await Promise.all([
    loadHasPriorOrder(ctx, campaigns, emailKey),
    loadUsage(ctx, campaigns, emailKey),
    loadGiftProducts(ctx, campaigns, currency),
    resolveCodes(ctx.models.CampaignCode, input.codes, emailKey),
  ]);

  const codes: EngineInput["codes"] = new Map(
    Array.from(codeResolution.resolved.entries()).map(([campaignId, r]) => [
      campaignId,
      { campaignId: r.campaignId, code: r.code, codeId: r.codeId },
    ])
  );

  const shippingRates = config.shipping.enabled
    ? config.shipping.rates.map((r) => ({ label: r.label, amount: toMinorUnits(r.amount, currency) }))
    : [];

  const engineInput: EngineInput = {
    now: Date.now(),
    lines: reprice.lines.map((l) => ({
      key: l.key,
      productId: l.productId,
      collectionIds: l.collectionIds,
      category: l.category,
      unitPrice: l.unitPrice,
      quantity: l.quantity,
      title: l.title,
    })),
    campaigns,
    codes,
    customer: { emailKey, hasPriorOrder },
    usage,
    shippingRates,
    giftProducts,
  };

  const result = evaluate(engineInput);

  const byKey = new Map(result.lines.map((l) => [l.key, l]));
  const lines: QuoteLine[] = reprice.lines.map((l) => {
    const r = byKey.get(l.key);
    return { ...l, discount: r?.discount ?? 0, allocations: r?.allocations ?? [] };
  });

  const titleById = new Map(campaigns.map((c) => [c.id, c.title]));
  const progress: QuoteProgress[] = result.progress.map((p) => ({
    ...p,
    message: progressMessage(p, titleById.get(p.campaignId) ?? "this offer", config.region),
  }));

  return {
    lines,
    invalid: reprice.invalid,
    stockWarnings: reprice.stockWarnings,
    gifts: result.gifts,
    applied: result.applied,
    rejectedCodes: [...codeResolution.preRejected, ...result.rejectedCodes],
    progress,
    shipping: result.shipping,
    totals: result.totals,
    customer: { emailKey, hasPriorOrder },
    currency,
  };
}
