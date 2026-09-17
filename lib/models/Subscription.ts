import mongoose from "mongoose";

export const subscriptionSchema = new mongoose.Schema({
  customerEmail: String,
  customerName: String,
  phone: String,
  stripeCustomerId: String,
  stripeSubscriptionId: { type: String, unique: true, sparse: true },
  stripeSessionId: String,
  planName: { type: String, default: "Pantry Club" },
  status: {
    type: String,
    enum: ["active", "canceled", "past_due"],
    default: "active",
  },
  paymentMethod: { type: String, enum: ["stripe", "manual"], default: "stripe" },
  paymentStatus: { type: String, enum: ["Pending", "Paid"], default: "Paid" },
  planPrice: { type: Number, default: 0 },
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
  paymentProofUrl: { type: String, default: "" },
  paymentProofUploadedAt: Date,
  startDate: { type: Date, default: Date.now },
  canceledAt: Date,
});

subscriptionSchema.index({ status: 1 });
subscriptionSchema.index({ startDate: -1 });

const Subscription = mongoose.models.Subscription || mongoose.model("Subscription", subscriptionSchema);

export default Subscription;
