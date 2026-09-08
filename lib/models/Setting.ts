import mongoose from "mongoose";

export const SettingSchema = new mongoose.Schema({
    bannerMessage: { type: String, default: "" },
    showBanner: { type: Boolean, default: false },
    expectedShipDateDefault: { type: String, default: "" },
    checkoutMethod: { type: String, enum: ["stripe", "manual"], default: "stripe" },
    manualPaymentInstructions: { type: String, default: "" },
    pantryClubPlanName: { type: String, default: "Pantry Club" },
    pantryClubPrice: { type: Number, default: 0 },
    pantryClubPriceId: { type: String, default: "" },
    siteRating: { type: Number, default: 4.9, min: 0, max: 5 },
    siteReviewCount: { type: Number, default: 120, min: 0 },
    updatedAt: { type: Date, default: Date.now },
});

const Setting = mongoose.models.Setting || mongoose.model("Setting", SettingSchema);

export default Setting;
