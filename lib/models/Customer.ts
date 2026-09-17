import mongoose from "mongoose";

export const customerSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true, required: true },
  phone: String,
  address: {
    line1: String,
    line2: String,
    city: String,
    state: String,
    postalCode: String,
    country: String,
  },
  orders: {
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }],
    default: []
  },
  totalOrders: { type: Number, default: 0 },
  totalSpent: { type: Number, default: 0 },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },

  // --- Analytics fields --------------------------------------------------
  firstOrderAt: Date,
  lastOrderAt: Date,
  tags: { type: [String], default: [] },
  marketingOptIn: { type: Boolean, default: false },
});

customerSchema.index({ totalSpent: -1 });
customerSchema.index({ createdAt: -1 });
customerSchema.index({ lastOrderAt: -1 });

const Customer = mongoose.models.Customer || mongoose.model("Customer", customerSchema);

export default Customer;;