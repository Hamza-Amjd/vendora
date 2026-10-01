/**
 * Re-prices a cart from the Product database instead of trusting whatever
 * price the browser sent — the gap that let the storefront's client-side
 * "first order free shipping" promo (and, in principle, a tampered price)
 * go straight through to Stripe. See lib/campaigns/engine.ts for what
 * happens to these prices next.
 *
 * Mirrors the pricing rules the storefront and legacy checkout already use
 * (see docs/campaigns.md): sizes[].priceChange is an ABSOLUTE size price
 * when positive (matching the admin form's "Size Price, 0 = base price"
 * label and legacy app/api/checkout/route.ts toUnitAmount — this was a
 * deliberate decision, since the storefront itself currently treats it as
 * additive; see the size-price audit in scripts/backfill-order-keys.mjs),
 * bundle variants and Mix & Match are priced at their own price with NO
 * product.discount applied (matching how the storefront prices them today).
 */
import mongoose from "mongoose";
import { toMinorUnits } from "@/lib/currency";
import type { TenantModels } from "@/lib/tenant-db";
import type { Minor } from "@/lib/campaigns/types";

export type RepriceItemInput = {
  id?: string | number;
  _id?: string | number;
  /** Bundle variant id, when the caller has one. Falls back to matching by title, edition, or price. */
  variantId?: string | number;
  title?: string;
  category?: string;
  price?: number;
  size?: string | { name?: string; priceChange?: number } | null;
  color?: string;
  quantity?: number;
  isMixAndMatch?: boolean;
  media?: string[];
  images?: string[];
};

export type RepricedLine = {
  key: string;
  productId: string;
  title: string;
  image: string;
  unitPrice: Minor;
  quantity: number;
  collectionIds: string[];
  category: string;
  size?: string;
  color?: string;
  isBundleVariant: boolean;
  isMixAndMatch: boolean;
};

export type InvalidLine = { index: number; reason: string };
export type StockWarning = { productId: string; title: string; requested: number; inStock: number };

export type RepriceResult = {
  lines: RepricedLine[];
  invalid: InvalidLine[];
  stockWarnings: StockWarning[];
};

const MAX_LINES = 100;
const MAX_QTY = 99;

function stripMixMatchPrefix(id: string): string {
  return id.startsWith("mixmatch-") ? id.slice("mixmatch-".length) : id;
}

/** Decimal128 (as returned by .lean(), which skips the schema's toJSON getter) -> number. */
export function decimal(v: unknown): number {
  if (v == null) return 0;
  const n = Number((v as { toString?: () => string })?.toString?.() ?? v);
  return Number.isFinite(n) ? n : 0;
}

export async function repriceCart(
  Product: TenantModels["Product"],
  items: RepriceItemInput[],
  currency: string
): Promise<RepriceResult> {
  const invalid: InvalidLine[] = [];
  const capped = items.slice(0, MAX_LINES);
  for (let i = MAX_LINES; i < items.length; i++) invalid.push({ index: i, reason: "too_many_items" });

  const productIds = new Set<string>();
  for (const item of capped) {
    const raw = String(item._id ?? item.id ?? "");
    const id = stripMixMatchPrefix(raw);
    if (id && mongoose.Types.ObjectId.isValid(id)) productIds.add(id);
  }

  const products = productIds.size
    ? await Product.find({ _id: { $in: Array.from(productIds) } })
        .select("title price discount sizes bundleProducts isBundle isMixAndMatch category collections stock archivedAt")
        .lean<any[]>()
    : [];
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines: RepricedLine[] = [];
  const requestedByProduct = new Map<string, number>();

  capped.forEach((item, index) => {
    const raw = String(item._id ?? item.id ?? "");
    const productId = stripMixMatchPrefix(raw);
    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      invalid.push({ index, reason: "invalid_product_id" });
      return;
    }

    const product = byId.get(productId);
    if (!product) {
      invalid.push({ index, reason: "product_not_found" });
      return;
    }
    if (product.archivedAt) {
      invalid.push({ index, reason: "product_archived" });
      return;
    }

    const quantity = Math.min(MAX_QTY, Math.max(1, Math.trunc(Number(item.quantity) || 1)));
    const category: string = product.category || "";
    const collectionIds: string[] = (product.collections || []).map((c: unknown) => String(c));
    const image: string = item.media?.[0] || item.images?.[0] || "";

    let unitMajor: number;
    let title: string;
    let sizeName: string | undefined;
    let isBundleVariant = false;
    let isMixAndMatch = false;

    if (item.isMixAndMatch) {
      isMixAndMatch = true;
      unitMajor = decimal(product.price);
      title = item.title || product.title;
    } else if (product.isBundle) {
      const bundleProducts: any[] = product.bundleProducts || [];
      let variant = item.variantId
        ? bundleProducts.find(
            (b) => String(b.id) === String(item.variantId) || String(b._id) === String(item.variantId)
          )
        : undefined;

      if (!variant && item.title) {
        variant = bundleProducts.find(
          (b) =>
            b.name === item.title ||
            (b.edition && (item.category === b.edition || item.title?.includes(b.edition)))
        );
      }

      if (!variant && typeof item.price === "number") {
        variant = bundleProducts.find((b) => Number(b.price) === item.price);
      }

      if (variant) {
        isBundleVariant = true;
        unitMajor = Number(variant.price) || 0;
        title = variant.name || product.title;
        sizeName = variant.edition || undefined;
      } else if (decimal(product.price) > 0) {
        unitMajor = decimal(product.price);
        title = item.title || product.title;
      } else if (bundleProducts.length > 0) {
        variant = bundleProducts[0];
        isBundleVariant = true;
        unitMajor = Number(variant.price) || 0;
        title = variant.name || product.title;
        sizeName = variant.edition || undefined;
      } else {
        invalid.push({ index, reason: "bundle_variant_not_found" });
        return;
      }
    } else {
      const sizeInput = item.size;
      const sizeNameFromInput = typeof sizeInput === "string" ? sizeInput : sizeInput?.name;
      const sizeDoc = sizeNameFromInput
        ? (product.sizes || []).find((s: any) => s.name === sizeNameFromInput)
        : undefined;
      // A size's priceChange is an ABSOLUTE size price when positive — see
      // the file header. `typeof sizeInput === "object"` covers a caller
      // that already resolved the size object (e.g. a future storefront
      // sending { name, priceChange } directly) with the same rule.
      const explicitPriceChange =
        typeof sizeInput === "object" && sizeInput ? Number(sizeInput.priceChange ?? 0) : undefined;
      const sizePrice = explicitPriceChange !== undefined ? explicitPriceChange : decimal(sizeDoc?.priceChange);

      const base = sizePrice > 0 ? sizePrice : decimal(product.price);
      const discountPct = Number(product.discount ?? 0);
      unitMajor = discountPct > 0 && discountPct < 100 ? base * ((100 - discountPct) / 100) : base;
      title = product.title;
      sizeName = sizeNameFromInput;
    }

    lines.push({
      key: `${index}:${productId}${sizeName ? `:${sizeName}` : ""}`,
      productId,
      title,
      image,
      unitPrice: Math.max(0, toMinorUnits(unitMajor, currency)),
      quantity,
      collectionIds,
      category,
      size: sizeName,
      color: item.color,
      isBundleVariant,
      isMixAndMatch,
    });

    requestedByProduct.set(productId, (requestedByProduct.get(productId) || 0) + quantity);
  });

  const stockWarnings: StockWarning[] = [];
  for (const [productId, requested] of requestedByProduct) {
    const product = byId.get(productId);
    if (!product || typeof product.stock !== "number") continue;
    if (requested > product.stock) {
      stockWarnings.push({ productId, title: product.title, requested, inStock: product.stock });
    }
  }

  return { lines, invalid, stockWarnings };
}
