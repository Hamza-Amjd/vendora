"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { columns, renderCampaignCard } from "@/components/campaigns/CampaignColumns";
import type { CampaignRow } from "@/components/campaigns/types";
import { DataTable } from "@/components/custom ui/DataTable";
import { Button } from "@/components/ui/button";
import Loader from "@/components/custom ui/Loader";
import DashboardPageFrame from "@/components/layout/DashboardPageFrame";

const CampaignsPage = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);

  const getCampaigns = async () => {
    try {
      const res = await fetch("/api/campaigns", { method: "GET" });
      const data = await res.json();
      setCampaigns(Array.isArray(data) ? data : []);
    } catch (err) {
      console.log("[campaigns_GET]", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getCampaigns();
  }, []);

  return (
    <DashboardPageFrame
      title="Campaigns"
      description="Free shipping, discounts and other promotions — fully configurable, evaluated server-side at checkout."
      action={
        <Button className="bg-blue-1 text-white" onClick={() => router.push("/campaigns/new")}>
          <Plus className="h-4 w-4 mr-2" />
          New campaign
        </Button>
      }
    >
      {loading ? (
        <Loader />
      ) : (
        <DataTable
          columns={columns}
          data={campaigns}
          searchKey="title"
          searchPlaceholder="Search campaigns..."
          viewStorageKey="campaigns"
          renderCard={renderCampaignCard}
          emptyMessage="No campaigns yet. Start with “First order free shipping”."
        />
      )}
    </DashboardPageFrame>
  );
};

export default CampaignsPage;
