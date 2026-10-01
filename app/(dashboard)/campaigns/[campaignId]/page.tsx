"use client";

import { useCallback, useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import toast from "react-hot-toast";

import Loader from "@/components/custom ui/Loader";
import DetailPageShell from "@/components/layout/DetailPageShell";
import CampaignForm from "@/components/campaigns/CampaignForm";
import { StatusBadge } from "@/components/campaigns/CampaignColumns";
import { Button } from "@/components/ui/button";
import type { CampaignRow } from "@/components/campaigns/types";

const CampaignDetailsPage = (props: { params: Promise<{ campaignId: string }> }) => {
  const params = use(props.params);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [duplicating, setDuplicating] = useState(false);
  const [campaign, setCampaign] = useState<CampaignRow | null>(null);

  const getCampaign = useCallback(async () => {
    try {
      const res = await fetch(`/api/campaigns/${params.campaignId}`, { method: "GET" });
      const data = await res.json();
      setCampaign(data);
    } catch (err) {
      console.log("[campaignId_GET]", err);
    } finally {
      setLoading(false);
    }
  }, [params.campaignId]);

  useEffect(() => {
    getCampaign();
  }, [getCampaign]);

  const setStatus = async (status: CampaignRow["status"]) => {
    try {
      const res = await fetch(`/api/campaigns/${params.campaignId}`, { method: "POST", body: JSON.stringify({ status }) });
      if (res.ok) {
        toast.success(`Campaign ${status}`);
        getCampaign();
      } else {
        toast.error("Couldn't update status.");
      }
    } catch (err) {
      console.log("[campaignId_status]", err);
      toast.error("Couldn't update status.");
    }
  };

  const duplicate = async () => {
    if (!campaign) return;
    setDuplicating(true);
    try {
      const { _id, derivedStatus, stats, createdAt, updatedAt, ...input } = campaign;
      const res = await fetch("/api/campaigns", {
        method: "POST",
        body: JSON.stringify({ ...input, name: `${input.name} (copy)`, title: `${input.title} (copy)`, status: "draft" }),
      });
      const body = await res.json().catch(() => null);
      if (res.ok && body?._id) {
        toast.success("Campaign duplicated");
        router.push(`/campaigns/${body._id}`);
      } else {
        toast.error(body?.message || "Couldn't duplicate campaign");
      }
    } finally {
      setDuplicating(false);
    }
  };

  return (
    <DetailPageShell
      title={loading ? "Campaign" : campaign?.title ?? "Campaign"}
      subtitle={!loading ? "Edit this campaign — changes take effect for live carts immediately on save." : undefined}
      backHref="/campaigns"
      actions={
        !loading && campaign ? (
          <div className="flex items-center gap-2">
            <StatusBadge status={campaign.derivedStatus} />
            <Button type="button" variant="outline" size="sm" onClick={duplicate} disabled={duplicating}>
              <Copy className="mr-1.5 h-3.5 w-3.5" /> {duplicating ? "Duplicating..." : "Duplicate"}
            </Button>
            {campaign.status !== "archived" && (
              <Button type="button" variant="outline" size="sm" onClick={() => setStatus(campaign.status === "paused" ? "active" : "paused")}>
                {campaign.status === "paused" ? "Resume" : "Pause"}
              </Button>
            )}
            {campaign.status !== "archived" && (
              <Button type="button" variant="outline" size="sm" onClick={() => setStatus("archived")}>
                Archive
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {loading ? <Loader /> : <CampaignForm initialData={campaign} />}
    </DetailPageShell>
  );
};

export default CampaignDetailsPage;
