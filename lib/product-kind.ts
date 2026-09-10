export const PRODUCT_KINDS = ["standard", "custom", "blindbox"] as const;

export type ProductKind = (typeof PRODUCT_KINDS)[number];

export const PRODUCT_KIND_LABELS: Record<ProductKind, string> = {
  standard: "Standard",
  custom: "Custom",
  blindbox: "Blindbox",
};

export function isProductKind(value: unknown): value is ProductKind {
  return typeof value === "string" && (PRODUCT_KINDS as readonly string[]).includes(value);
}

export function normalizeProductKind(value: unknown): ProductKind {
  return isProductKind(value) ? value : "standard";
}

/** Standard products keep a listed price; custom and blindbox may omit it. */
export function productKindRequiresPrice(kind: ProductKind): boolean {
  return kind === "standard";
}

export function productKindShowsDiscount(kind: ProductKind): boolean {
  return kind === "standard" || kind === "blindbox";
}

/**
 * Mongo filter for `type`. Documents created before this field existed are
 * treated as standard so storefront `?type=standard` still returns them.
 */
export function productKindMongoFilter(kind: string | null): Record<string, unknown> | null {
  if (!kind || !isProductKind(kind)) return null;
  if (kind === "standard") {
    return { $or: [{ type: "standard" }, { type: { $exists: false } }, { type: null }] };
  }
  return { type: kind };
}

/** Optional subcategory list. Empty is valid — a category does not need subs. */
export function normalizeCategorySubs(subs: unknown): string[] {
  const parts = Array.isArray(subs)
    ? subs
    : typeof subs === "string"
      ? [subs]
      : [];
  return [...new Set(
    parts
      .flatMap((s) => (typeof s === "string" ? s.split(",") : []))
      .map((s) => s.trim())
      .filter(Boolean)
  )];
}
