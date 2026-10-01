/**
 * Types for the pure campaigns pricing engine (lib/campaigns/engine.ts).
 *
 * Money is always integer minor units (cents, or whole units for a
 * zero-decimal currency like JPY) — see lib/currency.ts toMinorUnits/
 * fromMinorUnits, which is where the conversion to/from major units happens,
 * outside this module. Nothing here touches mongoose or the clock directly;
 * `now` is passed in so the engine stays pure and testable.
 */

export type Minor = number;

export type CampaignType =
  | "free_shipping"
  | "order_discount"
  | "product_discount"
  | "volume"
  | "bxgy"
  | "gift";

/** Which Shopify-style discount class this campaign occupies for stacking. */
export type CampaignClass = "product" | "order" | "shipping";

export function classForType(type: CampaignType): CampaignClass {
  switch (type) {
    case "free_shipping":
      return "shipping";
    case "order_discount":
      return "order";
    default:
      return "product";
  }
}

export type Targets = {
  all: boolean;
  productIds: ReadonlySet<string>;
  collectionIds: ReadonlySet<string>;
  categories: ReadonlySet<string>;
  excludeProductIds: ReadonlySet<string>;
};

export const ALL_TARGETS: Targets = {
  all: true,
  productIds: new Set(),
  collectionIds: new Set(),
  categories: new Set(),
  excludeProductIds: new Set(),
};

export function matchesTargets(
  targets: Targets,
  line: Pick<EngineLine, "productId" | "collectionIds" | "category">
): boolean {
  if (targets.excludeProductIds.has(line.productId)) return false;
  if (targets.all) return true;
  if (targets.productIds.has(line.productId)) return true;
  if (line.category && targets.categories.has(line.category)) return true;
  for (const c of line.collectionIds) if (targets.collectionIds.has(c)) return true;
  return false;
}

export type Benefit =
  | { type: "free_shipping"; mode: "free" | "flat" | "percent"; value: number }
  | {
      type: "order_discount";
      kind: "percent" | "fixed";
      /** Used when `tiers` is empty — a flat, non-tiered discount. */
      value: number;
      tiers: { min: Minor; value: number }[]; // sorted ascending by min; value is % (0-100) or Minor fixed amount
      maxAmount: Minor; // 0 = uncapped
    }
  | { type: "product_discount"; kind: "percent" | "fixed"; value: number; maxAmount: Minor }
  | { type: "volume"; tiers: { minQty: number; kind: "percent" | "fixed"; value: number }[] }
  | {
      type: "bxgy";
      buyQty: number;
      buy: Targets;
      getQty: number;
      get: Targets;
      kind: "percent" | "fixed";
      value: number; // percent 100 = free
      maxApplications: number; // 0 = unlimited
    }
  | { type: "gift"; productId: string; size?: string; quantity: number; requireStock: boolean };

export type CompiledCampaign = {
  id: string;
  /** Set for the implicit campaign synthesized from Setting.shipping.freeShippingThreshold. */
  builtin?: string;
  title: string;
  type: CampaignType;
  cls: CampaignClass;
  trigger: "automatic" | "code";
  startsAt: number | null;
  endsAt: number | null;
  priority: number;
  createdAt: number;
  combinesWith: { product: boolean; order: boolean; shipping: boolean };
  customer: "all" | "first_order" | "returning";
  minSubtotal: Minor;
  minQuantity: number;
  targets: Targets;
  limits: { totalUses: number; perCustomer: number }; // 0 = unlimited
  benefit: Benefit;
};

export type EngineLine = {
  key: string;
  productId: string;
  collectionIds: readonly string[];
  category: string;
  unitPrice: Minor;
  quantity: number;
  title: string;
};

export type ResolvedCode = { campaignId: string; code: string; codeId: string };

export type RejectReason =
  | "not_found"
  | "disabled"
  | "not_started"
  | "expired"
  | "usage_limit"
  | "customer_limit"
  | "first_order_only"
  | "returning_only"
  | "requires_email"
  | "min_subtotal"
  | "min_quantity"
  | "no_eligible_items"
  | "not_combinable"
  | "better_offer_applied"
  | "assigned_to_other";

export type EngineInput = {
  now: number;
  lines: EngineLine[];
  campaigns: CompiledCampaign[];
  /** campaignId -> the code that resolved to it (only code-trigger campaigns appear here). */
  codes: Map<string, ResolvedCode>;
  customer: { emailKey: string | null; hasPriorOrder: boolean | null };
  /** campaignId -> usage so far, for campaigns that have a limit set. */
  usage: Map<string, { total: number; mine: number }>;
  shippingRates: { label: string; amount: Minor }[];
  giftProducts: Map<string, { title: string; unitPrice: Minor; available: boolean; stock: number }>;
};

export type EngineResult = {
  lines: { key: string; discount: Minor; allocations: { campaignId: string; amount: Minor }[] }[];
  gifts: {
    campaignId: string;
    productId: string;
    title: string;
    unitPrice: Minor;
    quantity: number;
    size?: string;
  }[];
  applied: {
    campaignId: string;
    title: string;
    type: CampaignType;
    cls: CampaignClass;
    code?: string;
    codeId?: string;
    amount: Minor;
    shippingDiscount: Minor;
  }[];
  rejectedCodes: { code: string; reason: RejectReason }[];
  progress: {
    campaignId: string;
    kind: "subtotal" | "quantity" | "email";
    current: number;
    threshold: number;
    remaining: number;
  }[];
  shipping: { label: string; original: Minor; amount: Minor }[];
  totals: {
    subtotal: Minor;
    productDiscount: Minor;
    orderDiscount: Minor;
    giftValue: Minor;
    merchandiseDiscount: Minor;
    cheapestShipping: Minor | null;
    totalBeforeTax: Minor;
  };
};
