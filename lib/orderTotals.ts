/** Round to cents so $30 + $5.99 stays exact in the UI. */
export const roundMoney = (n: number) => Math.round(n * 100) / 100;

type OrderLine = {
  price?: number;
  quantity?: number;
  product?: { price?: number } | null;
};

/** Price charged on the order, not the current catalog price. */
export function lineItemUnitPrice(item: OrderLine): number {
  if (typeof item.price === "number" && Number.isFinite(item.price)) {
    return item.price;
  }
  const catalog = Number(item.product?.price);
  return Number.isFinite(catalog) ? catalog : 0;
}

export function itemsSubtotal(products: OrderLine[] = []): number {
  return roundMoney(
    products.reduce(
      (sum, item) => sum + lineItemUnitPrice(item) * (Number(item.quantity) || 0),
      0
    )
  );
}

/**
 * Manual (and some Stripe) orders stored shipping inside totalAmount without
 * shippingAmount. Infer the remainder so the breakdown matches the line items.
 */
export function resolveShippingAmount(order: {
  shippingAmount?: number;
  taxAmount?: number;
  discountAmount?: number;
  totalAmount?: number;
  products?: OrderLine[];
}): number {
  const stored = Number(order.shippingAmount) || 0;
  if (stored > 0) return roundMoney(stored);

  const remainder = roundMoney(
    (Number(order.totalAmount) || 0) -
      itemsSubtotal(order.products) -
      (Number(order.taxAmount) || 0) +
      (Number(order.discountAmount) || 0)
  );
  return remainder > 0.005 ? remainder : 0;
}
