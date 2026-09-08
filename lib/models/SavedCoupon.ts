import mongoose from "mongoose";

export const savedCouponSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: "" },
  code: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const SavedCoupon =
  mongoose.models.SavedCoupon || mongoose.model("SavedCoupon", savedCouponSchema);

export default SavedCoupon;
