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
});

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);

export default Order;
