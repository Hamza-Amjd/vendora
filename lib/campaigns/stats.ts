/**
 * Redemption stats, read straight from Order.appliedCampaigns — there's no
 * separate redemption ledger (see docs/campaigns.md "Usage tracking").
 * "Counts" the same way eligibility does: status !== "Cancelled" and
 * paymentStatus not in Failed/Refunded, so a cancelled order's stats
 * disappear the same way its usage-limit consumption does.
 */
import mongoose from "mongoose";
import type { TenantModels } from "@/lib/tenant-db";

export type CampaignStats = { redemptions: number; discountTotal: number; revenue: number };

const COUNTS_FILTER = { status: { $ne: "Cancelled" }, paymentStatus: { $nin: ["Failed", "Refunded"] } };

/** One campaign's stats. */
export async function getCampaignStats(Order: TenantModels["Order"], campaignId: string): Promise<CampaignStats> {
  if (!mongoose.Types.ObjectId.isValid(campaignId)) return { redemptions: 0, discountTotal: 0, revenue: 0 };

  const [row] = await Order.aggregate([
    { $match: { ...COUNTS_FILTER, "appliedCampaigns.campaign": new mongoose.Types.ObjectId(campaignId) } },
    { $unwind: "$appliedCampaigns" },
    { $match: { "appliedCampaigns.campaign": new mongoose.Types.ObjectId(campaignId) } },
    {
      $group: {
        _id: null,
        redemptions: { $sum: 1 },
        discountTotal: { $sum: { $add: ["$appliedCampaigns.amount", "$appliedCampaigns.shippingDiscount"] } },
        revenue: { $sum: "$totalAmount" },
      },
    },
  ]);

  return row
    ? { redemptions: row.redemptions, discountTotal: row.discountTotal, revenue: row.revenue }
    : { redemptions: 0, discountTotal: 0, revenue: 0 };
}

/** Every real (non-builtin) campaign's stats in one aggregation, for the list page. */
export async function getAllCampaignStats(Order: TenantModels["Order"]): Promise<Map<string, CampaignStats>> {
  const rows = await Order.aggregate([
    { $match: { ...COUNTS_FILTER, appliedCampaigns: { $exists: true, $ne: [] } } },
    { $unwind: "$appliedCampaigns" },
    { $match: { "appliedCampaigns.campaign": { $ne: null } } },
    {
      $group: {
        _id: "$appliedCampaigns.campaign",
        redemptions: { $sum: 1 },
        discountTotal: { $sum: { $add: ["$appliedCampaigns.amount", "$appliedCampaigns.shippingDiscount"] } },
        revenue: { $sum: "$totalAmount" },
      },
    },
  ]);

  const map = new Map<string, CampaignStats>();
  for (const row of rows) {
    map.set(String(row._id), { redemptions: row.redemptions, discountTotal: row.discountTotal, revenue: row.revenue });
  }
  return map;
}
