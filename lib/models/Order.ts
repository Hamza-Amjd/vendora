import mongoose from "mongoose";

export const orderSchema = new mongoose.Schema({
  customerEmail: String,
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
});

orderSchema.index({ createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ customerEmail: 1, createdAt: -1 });
orderSchema.index({ "products.product": 1 });
orderSchema.index({ channel: 1, createdAt: -1 });

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);

export default Order;
