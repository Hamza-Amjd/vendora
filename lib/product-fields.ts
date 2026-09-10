/**
 * Optional product fields a store can hide.
 *
 * The catalogue is shared across very different stores - a ghee brand wants
 * "Biological Source", a mattress brand does not - so each tenant chooses which
 * of these its product form shows. Core fields (title, media, price, category,
 * stock, collections, sizes) are never optional and are not listed here.
 *
 * Stored on the tenant document as `productFields`.
 */
export type ProductFieldKey =
  | "productOverview"
  | "features"
  | "flavour"
  | "biologicalSource"
  | "edition"
  | "brand"
  | "warranty"
  | "wholesalePrice"
  | "tags"
  | "isBestSeller"
  | "rating"
  | "stripePriceId"
  | "isPreorder"
  | "deliveryNotice"
  | "specifications"
  | "productType"
  | "subcategory"
  | "colors"
  | "material"
  | "sizeGuide";

export const PRODUCT_FIELDS: {
  key: ProductFieldKey;
  label: string;
  hint: string;
  /**
   * Hidden when `productFields` is empty (the legacy "show everything" default).
   * A store must turn these on in Settings so existing catalogues are not
   * suddenly given fashion/custom-product fields.
   */
  optIn?: boolean;
}[] = [
  { key: "productOverview", label: "Product overview", hint: "Long-form description block." },
  { key: "features", label: "Feature list", hint: "Bulleted selling points." },
  { key: "flavour", label: "Type / Flavour", hint: "e.g. Wildflower Honey, A2 Ghee." },
  { key: "biologicalSource", label: "Biological source", hint: "e.g. Bees, Cow, Buffalo." },
  { key: "edition", label: "Edition", hint: "e.g. Limited Edition, Spring Harvest." },
  { key: "brand", label: "Brand", hint: "For multi-brand catalogues." },
  { key: "warranty", label: "Warranty", hint: "For durable goods." },
  { key: "wholesalePrice", label: "Wholesale price", hint: "Trade price shown on wholesale requests." },
  { key: "tags", label: "Tags", hint: "Free-form search keywords." },
  { key: "isBestSeller", label: "Best seller flag", hint: "Highlights the product on the storefront." },
  { key: "rating", label: "Rating & review count", hint: "Manual star rating per product." },
  { key: "stripePriceId", label: "Stripe Price ID", hint: "Required only for subscription products." },
  { key: "isPreorder", label: "Pre-order", hint: "Pre-order flag and expected ship date." },
  { key: "deliveryNotice", label: "Delivery notice", hint: "Per-product shipping note." },
  { key: "specifications", label: "Specifications", hint: "Key/value spec table." },
  { key: "productType", label: "Product type", hint: "Standard, custom, or blindbox. Also adds type on categories.", optIn: true },
  { key: "subcategory", label: "Subcategory", hint: "Optional. Only appears when the chosen category has subcategories.", optIn: true },
  { key: "colors", label: "Colors", hint: "Color options for apparel and similar products.", optIn: true },
  { key: "material", label: "Materials", hint: "Fabric or material tags.", optIn: true },
  { key: "sizeGuide", label: "Size guide", hint: "Per-product size chart copy.", optIn: true },
];

export const ALL_PRODUCT_FIELD_KEYS = PRODUCT_FIELDS.map((f) => f.key);

/** Keys that an unconfigured store already shows (excludes opt-in fields). */
export const DEFAULT_PRODUCT_FIELD_KEYS = PRODUCT_FIELDS.filter((f) => !f.optIn).map((f) => f.key);

/**
 * Whether a field should render.
 *
 * An empty list means "show every legacy optional field" - that is the stored
 * default, so a tenant that has never configured this keeps the full form.
 * Fields marked `optIn` stay hidden until the store enables them.
 */
export function isProductFieldEnabled(
  productFields: string[] | undefined | null,
  key: ProductFieldKey
): boolean {
  const field = PRODUCT_FIELDS.find((f) => f.key === key);
  if (!productFields || productFields.length === 0) return !field?.optIn;
  return productFields.includes(key);
}
