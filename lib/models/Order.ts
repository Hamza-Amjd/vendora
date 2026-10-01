import mongoose from "mongoose";
import { normalizeAddressKey, normalizeEmailKey, normalizePhoneKey } from "@/lib/campaigns/identity";

export const orderSchema = new mongoose.Schema({
  customerEmail: String,
  // --- Campaign match keys ---------------------------------------------
  // Normalized identity keys, computed by the pre("save") hook below from
  // customerEmail / shippingAddress.phone / shippingAddress. Used to decide
  // campaign eligibility ("first order") and to flag orders whose phone or
  // address matches a different email (see lib/campaigns/identity.ts).
  customerEmailKey: String,
  phoneKey: String,
  addressKey: String,
  products: [
    {
      product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: false,
      },
      title: String,
      image: String,
      price: Number,
      isCustom: { type: Boolean, default: false },
      customName: String,
      customDescription: String,
      customSpecs: String,
      color: String,
      size: String,
      quantity: Number,
      // Set only on a campaign-priced (pricingMode: "server") order line.
      discountAmount: Number,
      isGift: Boolean,
    },
  ],
  shippingAddress: {
    name: String,
    line1: String,
    line2: String,
    city: String,
    state: String,
    postalCode: String,
    country: String,
    phone: String,
  },
  shippingRate: String,
  shippingAmount: { type: Number, default: 0 },
  totalAmount: Number,
  taxAmount: { type: Number, default: 0 },
  discountAmount: { type: Number, default: 0 },
  stripeSessionId: String,
  paymentIntentId: String,
  invoiceUrl: String,
  paymentProofUrl: { type: String, default: "" },
  paymentProofUploadedAt: Date,
  status: {
    type: String,
    default: "Pending", // Pending, Processing, Shipped, Delivered, Cancelled, Returned
  },
  paymentStatus: {
    type: String,
    default: "Pending", // Pending, Paid, Failed, Refunded
  },
  paymentMethod: {
    type: String,
    default: "Stripe", // Stripe, EasyPaisa, JazzCash, COD
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  trackingInfo: {
    carrier: String,
    trackingNumber: String,
    trackingUrl: String,
  },
  reason: String,

  // --- Analytics fields -----------------------------------------------
  // Denormalized at write time so aggregation pipelines can $sum a plain
  // field instead of re-deriving shipping/tax splits in every query (see
  // lib/orderTotals.ts, which existing order-detail UI already relies on
  // for the same math). merchandiseRevenue = sum(line price * qty).
  // netRevenue = totalAmount - taxAmount - shippingAmount.
  merchandiseRevenue: { type: Number, default: undefined },
  netRevenue: { type: Number, default: undefined },
  updatedAt: { type: Date, default: Date.now },
  statusHistory: {
    type: [
      {
        status: String,
        at: { type: Date, default: Date.now },
        by: String,
        note: String,
      },
    ],
    default: [],
  },
  shippedAt: Date,
  deliveredAt: Date,
  cancelledAt: Date,
  refundedAmount: { type: Number, default: 0 },
  refundedAt: Date,
  channel: {
    type: String,
    enum: ["web", "manual", "mobile", "wholesale"],
    default: "web",
  },
  tags: { type: [String], default: [] },
  internalNotes: String,

  // --- Campaigns (pricingMode: "server" orders only) --------------------
  // Left undefined (not []) on every other order, so the partial indexes
  // below stay small and a legacy order's shape is untouched.
  appliedCampaigns: {
    type: [
      new mongoose.Schema(
        {
          campaign: { type: mongoose.Schema.Types.ObjectId, ref: "Campaign" },
          // Set instead of `campaign` for the synthetic free-shipping-threshold
          // campaign, which has no Campaign document — see
          // lib/campaigns/compile.ts builtinThresholdCampaign.
          builtin: String,
          title: String,
          type: { type: String },
          code: String,
          amount: Number,
          shippingDiscount: Number,
        },
        { _id: false }
      ),
    ],
    default: undefined,
  },
  pricingMode: { type: String, enum: ["legacy", "server"], default: "legacy" },
});

orderSchema.index({ createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ customerEmail: 1, createdAt: -1 });
orderSchema.index({ "products.product": 1 });
orderSchema.index({ channel: 1, createdAt: -1 });

// Campaign match-key indexes. Partial (sparse-by-value) so legacy orders
// with no key computed yet (pre-backfill) don't bloat the index, and so a
// missing address/phone never collides with another missing one.
orderSchema.index(
  { customerEmailKey: 1, createdAt: -1 },
  { partialFilterExpression: { customerEmailKey: { $exists: true, $ne: null } } }
);
orderSchema.index(
  { phoneKey: 1 },
  { partialFilterExpression: { phoneKey: { $exists: true, $ne: null } } }
);
orderSchema.index(
  { addressKey: 1 },
  { partialFilterExpression: { addressKey: { $exists: true, $ne: null } } }
);
// Non-unique: Stripe retries the webhook, and a unique index would refuse
// to build on tenants that already have duplicate sessionIds from before
// the idempotency guard existed.
orderSchema.index(
  { stripeSessionId: 1 },
  { partialFilterExpression: { stripeSessionId: { $exists: true, $ne: null } } }
);
orderSchema.index(
  { "appliedCampaigns.campaign": 1 },
  { partialFilterExpression: { appliedCampaigns: { $exists: true } } }
);
orderSchema.index(
  { "appliedCampaigns.code": 1 },
  { partialFilterExpression: { "appliedCampaigns.code": { $exists: true, $ne: null } } }
);

/**
 * Compute campaign match keys from whatever identity fields changed.
 * Every Order write in this codebase goes through `new Order(...).save()`
 * or `doc.save()` (no insertMany/updateOne/bulkWrite on Order), so this
 * hook is the single place these keys need to be kept in sync.
 */
orderSchema.pre("save", function (next) {
  if (this.isNew || this.isModified("customerEmail")) {
    this.customerEmailKey = normalizeEmailKey(this.customerEmail) ?? undefined;
  }
  if (this.isNew || this.isModified("shippingAddress.phone")) {
    this.phoneKey = normalizePhoneKey(this.shippingAddress?.phone) ?? undefined;
  }
  if (this.isNew || this.isModified("shippingAddress")) {
    this.addressKey = normalizeAddressKey({
      line1: this.shippingAddress?.line1,
      postalCode: this.shippingAddress?.postalCode,
      country: this.shippingAddress?.country,
    }) ?? undefined;
  }
  next();
});

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);

export default Order;
