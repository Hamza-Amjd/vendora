import type { ProductKind } from "./product-kind";

export type { ProductKind };

export type CollectionType = {
  _id: string;
  title: string;
  description: string;
  image: string;
  products: ProductType[];
}

export type CategoryType = {
  _id: string;
  name: string;
  image: string;
  type?: ProductKind;
  subs?: string[];
}

export type ProductSizeType = {
  name: string;
  priceChange: number;
  description?: string;
};

export type ProductType = {
  _id: string;
  title: string;
  description: string;
  productOverview: string;
  features: string[];
  sizeGuide: string;
  media: string[];
  type?: ProductKind;
  category: string;
  subcategory?: string;
  collections: CollectionType[];
  tags: string[];
  sizes: ProductSizeType[];
  colors: string[];
  material?: string[];
  price?: number;
  wholesalePrice?: number;
  discount: number; // Now represents percentage
  createdAt: Date;
  updatedAt: Date;
  brand?: string;
  flavour?: string;
  biologicalSource?: string;
  edition?: string;
  specifications?: { name: string; value: string }[];
  warranty?: string;
  stock?: number;
  isBundle?: boolean;
  bundleProducts?: {
    id: number;
    name: string;
    edition: string;
    price: number;
    image: string;
    description: string;
    brand: string;
    flavour: string;
    biologicalSource: string;
  }[];
  // Mix & Match product type
  isMixAndMatch?: boolean;
  mixAndMatchSlots?: number;
  mixAndMatchProducts?: {
    id: string;
    name: string;
    image: string;
    description?: string;
    flavour?: string;
    edition?: string;
  }[];
  isPreorder?: boolean;
  expectedShipDate?: string;
  deliveryNotice?: string;
  rating?: number;
  reviewCount?: number;
  isBestSeller?: boolean;
  stripePriceId?: string;
  /** @deprecated Legacy field — use sizes[] instead */
  weight?: string;
}

export type OrderColumnType = {
  _id: string;
  customer: string;
  email: string;
  phone: string;
  products: number;
  itemCount: number;
  totalAmount: number;
  paymentStatus: string;
  paymentMethod?: string;
  hasPaymentProof?: boolean;
  fulfillmentStatus?: string;
  createdAt: string;
  originalCreatedAt: string;
}

export type OrderItemType = {
  product: ProductType;
  title?: string;
  image?: string;
  price?: number;
  isCustom?: boolean;
  customName?: string;
  customDescription?: string;
  customSpecs?: string;
  color: string;
  size: string;
  quantity: number;
}

export type CustomerType = {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  address?: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  orders: any[];
  totalOrders: number;
  totalSpent: number;
}