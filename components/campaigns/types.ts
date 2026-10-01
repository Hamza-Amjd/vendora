import type { CampaignInput } from "@/lib/campaigns/schema";
import type { DerivedStatus } from "@/lib/campaigns/status";
import type { CampaignStats } from "@/lib/campaigns/stats";

/** What the campaigns API returns: the stored document plus its derived (schedule-aware) status and usage stats. */
export type CampaignRow = CampaignInput & {
  _id: string;
  derivedStatus: DerivedStatus;
  stats: CampaignStats;
  createdAt?: string;
  updatedAt?: string;
};
