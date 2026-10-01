import mongoose from "mongoose";

/**
 * One store's promotions: free shipping, order/product discounts, BXGY,
 * volume breaks and free gifts (Phase 1 ships `free_shipping` only — see
 * lib/campaigns/schema.ts TYPE_META). Money is stored in major units
 * (like Setting.shipping), converted to minor units by
 * lib/campaigns/compile.ts before the engine ever sees it.
 *
 * `benefit` holds one optional sub-document per type; only the one
 * matching `type` is populated. `display` is filled in by Phase 4.
 */

const TargetsSchema = new mongoose.Schema(
  {
    all: { type: Boolean, default: true },
    productIds: { type: [String], default: [] },
    collectionIds: { type: [String], default: [] },
    categories: { type: [String], default: [] },
    excludeProductIds: { type: [String], default: [] },
  },
  { _id: false }
);

const TierSchema = new mongoose.Schema(
  {
    min: { type: Number, default: 0 }, // major units; order_discount tiers
    minQty: { type: Number, default: 0 }, // volume tiers
    kind: { type: String, enum: ["percent", "fixed"], default: "percent" },
    value: { type: Number, default: 0 },
  },
  { _id: false }
);

const BenefitSchema = new mongoose.Schema(
  {
    // free_shipping
    shipping: {
      mode: { type: String, enum: ["free", "flat", "percent"], default: "free" },
      value: { type: Number, default: 0 }, // major units for flat, 0-100 for percent
    },
    // order_discount / product_discount
    discount: {
      kind: { type: String, enum: ["percent", "fixed"], default: "percent" },
      value: { type: Number, default: 0 },
      maxAmount: { type: Number, default: 0 }, // major units, 0 = uncapped
      tiers: { type: [TierSchema], default: [] },
    },
    // volume
    volume: {
      tiers: { type: [TierSchema], default: [] },
    },
    // bxgy
    bxgy: {
      buyQty: { type: Number, default: 1 },
      buy: { type: TargetsSchema, default: () => ({}) },
      getQty: { type: Number, default: 1 },
      get: { type: TargetsSchema, default: () => ({}) },
      kind: { type: String, enum: ["percent", "fixed"], default: "percent" },
      value: { type: Number, default: 100 },
      maxApplications: { type: Number, default: 0 },
    },
    // gift
    gift: {
      productId: { type: String, default: "" },
      size: { type: String, default: "" },
      quantity: { type: Number, default: 1 },
      requireStock: { type: Boolean, default: false },
    },
  },
  { _id: false }
);

export const campaignSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },

    type: {
      type: String,
      enum: ["free_shipping", "order_discount", "product_discount", "volume", "bxgy", "gift"],
      required: true,
    },
    status: { type: String, enum: ["draft", "active", "paused", "archived"], default: "draft" },
    trigger: { type: String, enum: ["automatic", "code"], default: "automatic" },

    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    priority: { type: Number, default: 0 },

    combinesWith: {
      product: { type: Boolean, default: true },
      order: { type: Boolean, default: true },
      shipping: { type: Boolean, default: true },
    },

    conditions: {
      minSubtotal: { type: Number, default: 0 },
      minQuantity: { type: Number, default: 0 },
      customer: { type: String, enum: ["all", "first_order", "returning"], default: "all" },
      targets: { type: TargetsSchema, default: () => ({}) },
    },

    limits: {
      totalUses: { type: Number, default: 0 }, // 0 = unlimited
      perCustomer: { type: Number, default: 0 },
    },

    benefit: { type: BenefitSchema, default: () => ({}) },

    // Phase 4 fills this in; optional so earlier phases don't need to touch it.
    display: {
      badge: { type: String, default: "" },
      progressMessage: { type: String, default: "" },
      appliedMessage: { type: String, default: "" },
      showProgressBar: { type: Boolean, default: true },
      announcement: {
        enabled: { type: Boolean, default: false },
        text: { type: String, default: "" },
        link: { type: String, default: "" },
        showCountdown: { type: Boolean, default: false },
      },
      popup: {
        enabled: { type: Boolean, default: false },
        headline: { type: String, default: "" },
        body: { type: String, default: "" },
        image: { type: String, default: "" },
        ctaLabel: { type: String, default: "" },
        captureEmail: { type: Boolean, default: true },
        consentText: { type: String, default: "" },
        delaySeconds: { type: Number, default: 0 },
        frequency: { type: String, enum: ["once", "session", "daily"], default: "once" },
        pages: { type: [String], default: [] },
        successHeadline: { type: String, default: "" },
        successBody: { type: String, default: "" },
      },
    },

    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { minimize: false }
);

campaignSchema.index({ status: 1, endsAt: 1 });
campaignSchema.index({ updatedAt: -1 });

campaignSchema.pre("save", function (next) {
  this.updatedAt = new Date();
  next();
});

const Campaign = mongoose.models.Campaign || mongoose.model("Campaign", campaignSchema);

export default Campaign;
