import mongoose from "mongoose";

/**
 * Every redeemable code for every campaign lives here — a single shared
 * code (one document, maxUses high or 0/unlimited) and a generated batch
 * (many documents, one `batchId`, typically maxUses: 1 each) use the same
 * shape. See lib/campaigns/codes.ts for generation and resolution.
 */
export const campaignCodeSchema = new mongoose.Schema({
  campaign: { type: mongoose.Schema.Types.ObjectId, ref: "Campaign", required: true },
  code: { type: String, required: true, uppercase: true, trim: true },
  // 0 = unlimited. A batch code is normally 1 (single-use).
  maxUses: { type: Number, default: 1 },
  uses: { type: Number, default: 0 },
  disabled: { type: Boolean, default: false },
  // Groups codes generated together (for listing/exporting/deleting a batch at once).
  batchId: { type: String },
  // Set when a code was handed to one specific customer (e.g. a campaign
  // claim — see Phase 4) so it can't be redeemed under a different email.
  assignedEmailKey: { type: String },
  // A short-lived hold acquired at checkout-session-creation time for a
  // single-use code (maxUses === 1), so two concurrent checkouts can't both
  // "win" the same code — see lib/campaigns/codes.ts lockSingleUse. Expires
  // on its own (lockedUntil) if the checkout is abandoned.
  lockRef: { type: String, default: null },
  lockedUntil: { type: Date, default: null },
  redeemedAt: { type: Date, default: null },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  createdAt: { type: Date, default: Date.now },
});

campaignCodeSchema.index({ code: 1 }, { unique: true });
campaignCodeSchema.index({ campaign: 1, batchId: 1 });

const CampaignCode = mongoose.models.CampaignCode || mongoose.model("CampaignCode", campaignCodeSchema);

export default CampaignCode;
