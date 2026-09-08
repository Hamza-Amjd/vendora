import { ProductSizeType } from "./types";

type RawProduct = {
  _id?: string;
  sizes?: ProductSizeType[];
  weight?: string;
  toJSON?: () => RawProduct;
  [key: string]: unknown;
};

/** Normalize legacy weight field into sizes[] for API responses */
export function normalizeProductForResponse(product: RawProduct) {
  const data = product.toJSON ? product.toJSON() : { ...product };
  const sizes = (data.sizes as ProductSizeType[] | undefined) ?? [];

  if (sizes.length === 0 && data.weight) {
    data.sizes = [{ name: data.weight as string, priceChange: 0, description: "" }];
  }

  return data;
}

export function normalizeProductsForResponse(products: RawProduct[]) {
  return products.map((p) => normalizeProductForResponse(p));
}
