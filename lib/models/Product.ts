import mongoose from "mongoose";

export const ProductSchema = new mongoose.Schema({
  title: String,
  description: String,
  productOverview: String,
  features: [String],
  sizeGuide: String,
  media: [String],
  type: { type: String, enum: ["standard", "custom", "blindbox"], default: "standard" },
  category: String,
  subcategory: { type: String, default: "" },
  collections: [{ type: mongoose.Schema.Types.ObjectId, ref: "Collection" }],
  barcode: Number,
  brand: String,
  specifications: [{ name: String, value: String }],
  warranty: String,
  stock: { type: Number, default: 0 },
  tags: [String],
  sizes: [
    {
      name: String,
      priceChange: { type: mongoose.Schema.Types.Decimal128, get: (v: mongoose.Schema.Types.Decimal128) => parseFloat(v.toString()), default: 0 },
      description: String,
    }
  ],
  colors: [String],
  material: [String],
  price: {
    type: mongoose.Schema.Types.Decimal128,
    get: (v: mongoose.Schema.Types.Decimal128 | null | undefined) => {
      if (v == null) return undefined;
      return parseFloat(v.toString());
    },
  },
  wholesalePrice: { type: Number, default: 0 },
  discount: { type: Number, min: 0, max: 100, default: 0 }, // Changed to percentage
  edition: String,
  weight: String,
  flavour: String,
  biologicalSource: String,
  isBundle: { type: Boolean, default: false },
  bundleProducts: [{
    id: Number,
    name: String,
    edition: String,
    price: Number,
    image: String,
    description: String,
    brand: String,
    flavour: String,
    biologicalSource: String
  }],
  // Mix & Match product type — optional, all existing products default to false/empty
  isMixAndMatch: { type: Boolean, default: false },
  mixAndMatchSlots: { type: Number, default: 3 },
  mixAndMatchProducts: [{
    id: String,
    name: String,
    image: String,
    description: String,
    flavour: String,
    edition: String,
  }],
  isPreorder: { type: Boolean, default: false },
  expectedShipDate: String,
  deliveryNotice: String,
  rating: { type: Number, default: 4.9, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0, min: 0 },
  isBestSeller: { type: Boolean, default: false },
  stripePriceId: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },

  // --- Analytics / inventory fields ------------------------------------
  cost: { type: Number, default: undefined }, // unit cost, for margin
  sku: { type: String, default: "" },
  lowStockThreshold: { type: Number, default: 10 },
  archivedAt: Date,
}, { toJSON: { getters: true } });

ProductSchema.index({ stock: 1 });
ProductSchema.index({ category: 1, subcategory: 1 });
ProductSchema.index({ isBestSeller: 1 });
ProductSchema.index({ title: "text", tags: "text" });

const Product = mongoose.models.Product || mongoose.model("Product", ProductSchema);

export default Product;