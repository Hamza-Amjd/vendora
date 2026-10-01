/**
 * Turns a stored Campaign document (major-unit money, plain arrays) into a
 * CompiledCampaign (minor-unit money, Set-based targets) the pure engine
 * can evaluate cheaply and repeatedly. Also synthesizes the implicit
 * campaign for the legacy `Setting.shipping.freeShippingThreshold`, so a
 * store's existing free-shipping threshold keeps working unchanged once
 * it switches to server pricing — no migration needed.
 */
import { toMinorUnits } from "@/lib/currency";
import type { StoreConfig } from "@/lib/store-config";
import { classForType, type Benefit, type CampaignClass, type CampaignType, type CompiledCampaign, type Targets } from "./types";

type RawTargets = {
  all?: boolean;
  productIds?: string[];
  collectionIds?: string[];
  categories?: string[];
  excludeProductIds?: string[];
};

function toTargets(raw: RawTargets | undefined): Targets {
  return {
    all: raw?.all ?? true,
    productIds: new Set((raw?.productIds ?? []).map(String)),
    collectionIds: new Set((raw?.collectionIds ?? []).map(String)),
    categories: new Set((raw?.categories ?? []).map(String)),
    excludeProductIds: new Set((raw?.excludeProductIds ?? []).map(String)),
  };
}

/** Money if `kind === "fixed"`, otherwise a plain 0-100 percent (unchanged). */
function moneyOrPercent(kind: "percent" | "fixed", value: number, currency: string): number {
  return kind === "fixed" ? toMinorUnits(value, currency) : value;
}

function compileBenefit(type: CampaignType, raw: any, currency: string): Benefit {
  switch (type) {
    case "free_shipping":
      return {
        type: "free_shipping",
        mode: raw?.shipping?.mode ?? "free",
        value:
          raw?.shipping?.mode === "flat"
            ? toMinorUnits(Number(raw?.shipping?.value ?? 0), currency)
            : Number(raw?.shipping?.value ?? 0),
      };
    case "order_discount":
    case "product_discount": {
      const kind = raw?.discount?.kind === "fixed" ? "fixed" : "percent";
      return {
        type,
        kind,
        value: moneyOrPercent(kind, Number(raw?.discount?.value ?? 0), currency),
        maxAmount: toMinorUnits(Number(raw?.discount?.maxAmount ?? 0), currency),
        ...(type === "order_discount"
          ? {
              tiers: (raw?.discount?.tiers ?? [])
                .map((t: any) => ({
                  min: toMinorUnits(Number(t.min ?? 0), currency),
                  value: moneyOrPercent(kind, Number(t.value ?? 0), currency),
                }))
                .sort((a: { min: number }, b: { min: number }) => a.min - b.min),
            }
          : {}),
      } as Benefit;
    }
    case "volume":
      return {
        type: "volume",
        tiers: (raw?.volume?.tiers ?? [])
          .map((t: any) => {
            const kind = t.kind === "fixed" ? "fixed" : "percent";
            return { minQty: Number(t.minQty ?? 0), kind, value: moneyOrPercent(kind, Number(t.value ?? 0), currency) };
          })
          .sort((a: { minQty: number }, b: { minQty: number }) => a.minQty - b.minQty),
      };
    case "bxgy": {
      const kind = raw?.bxgy?.kind === "fixed" ? "fixed" : "percent";
      return {
        type: "bxgy",
        buyQty: Math.max(1, Number(raw?.bxgy?.buyQty ?? 1)),
        buy: toTargets(raw?.bxgy?.buy),
        getQty: Math.max(1, Number(raw?.bxgy?.getQty ?? 1)),
        get: toTargets(raw?.bxgy?.get),
        kind,
        value: moneyOrPercent(kind, Number(raw?.bxgy?.value ?? 100), currency),
        maxApplications: Math.max(0, Number(raw?.bxgy?.maxApplications ?? 0)),
      };
    }
    case "gift":
      return {
        type: "gift",
        productId: String(raw?.gift?.productId ?? ""),
        size: raw?.gift?.size || undefined,
        quantity: Math.max(1, Number(raw?.gift?.quantity ?? 1)),
        requireStock: Boolean(raw?.gift?.requireStock),
      };
  }
}

export type RawCampaignDoc = {
  _id: unknown;
  title: string;
  type: CampaignType;
  status: string;
  trigger: "automatic" | "code";
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
  priority?: number;
  createdAt?: Date | string;
  combinesWith?: { product?: boolean; order?: boolean; shipping?: boolean };
  conditions?: {
    minSubtotal?: number;
    minQuantity?: number;
    customer?: "all" | "first_order" | "returning";
    targets?: RawTargets;
  };
  limits?: { totalUses?: number; perCustomer?: number };
  benefit?: any;
};

export function compileCampaign(doc: RawCampaignDoc, currency: string): CompiledCampaign {
  const cls: CampaignClass = classForType(doc.type);
  return {
    id: String(doc._id),
    title: doc.title,
    type: doc.type,
    cls,
    trigger: doc.trigger,
    startsAt: doc.startsAt ? new Date(doc.startsAt).getTime() : null,
    endsAt: doc.endsAt ? new Date(doc.endsAt).getTime() : null,
    priority: Number(doc.priority ?? 0),
    createdAt: doc.createdAt ? new Date(doc.createdAt).getTime() : 0,
    combinesWith: {
      product: doc.combinesWith?.product ?? true,
      order: doc.combinesWith?.order ?? true,
      shipping: doc.combinesWith?.shipping ?? true,
    },
    customer: doc.conditions?.customer ?? "all",
    minSubtotal: toMinorUnits(Number(doc.conditions?.minSubtotal ?? 0), currency),
    minQuantity: Number(doc.conditions?.minQuantity ?? 0),
    targets: toTargets(doc.conditions?.targets),
    limits: {
      totalUses: Number(doc.limits?.totalUses ?? 0),
      perCustomer: Number(doc.limits?.perCustomer ?? 0),
    },
    benefit: compileBenefit(doc.type, doc.benefit, currency),
  };
}

/**
 * Synthesizes the legacy free-shipping threshold (Setting.shipping) as an
 * automatic, always-combinable campaign, so it keeps applying once a store
 * switches to server pricing — without needing a migration to turn it into
 * a real Campaign document. Returns null when the threshold is disabled.
 */
export function builtinThresholdCampaign(config: StoreConfig): CompiledCampaign | null {
  const { shipping, region } = config;
  if (!shipping.enabled || shipping.freeShippingThreshold <= 0) return null;

  return {
    id: "builtin:free-shipping-threshold",
    builtin: "free-shipping-threshold",
    title: "Free shipping threshold",
    type: "free_shipping",
    cls: "shipping",
    trigger: "automatic",
    startsAt: null,
    endsAt: null,
    priority: -1000, // lowest priority: an admin campaign should win ties
    createdAt: 0,
    combinesWith: { product: true, order: true, shipping: true },
    customer: "all",
    minSubtotal: toMinorUnits(shipping.freeShippingThreshold, region.currency),
    minQuantity: 0,
    targets: { all: true, productIds: new Set(), collectionIds: new Set(), categories: new Set(), excludeProductIds: new Set() },
    limits: { totalUses: 0, perCustomer: 0 },
    benefit: { type: "free_shipping", mode: "free", value: 0 },
  };
}
