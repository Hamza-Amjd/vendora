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
  | "specifications";

export const PRODUCT_FIELDS: {
  key: ProductFieldKey;
  label: string;
  hint: string;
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
];

export const ALL_PRODUCT_FIELD_KEYS = PRODUCT_FIELDS.map((f) => f.key);

/**
 * Whether a field should render.
 *
 * An empty list means "show everything" - that is the stored default, so a
 * tenant that has never configured this keeps the full form.
 */
export function isProductFieldEnabled(
  productFields: string[] | undefined | null,
  key: ProductFieldKey
): boolean {
  if (!productFields || productFields.length === 0) return true;
  return productFields.includes(key);
}
