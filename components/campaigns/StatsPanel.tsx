"use client";

import { TrendingUp } from "lucide-react";

import FormSection from "@/components/layout/FormSection";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import type { CampaignStats } from "@/lib/campaigns/stats";

export default function StatsPanel({ stats }: { stats: CampaignStats }) {
  const { money } = useMoney();

  return (
    <FormSection title="Stats" description="From orders this campaign has applied to (cancelled/failed/refunded orders don't count).">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Redemptions" value={String(stats.redemptions)} />
        <Stat label="Discount given" value={money(stats.discountTotal)} />
        <Stat label="Revenue from those orders" value={money(stats.revenue)} />
      </div>
    </FormSection>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <TrendingUp className="h-3.5 w-3.5" /> {label}
      </p>
      <p className="mt-1 text-xl font-semibold text-foreground">{value}</p>
    </div>
  );
}
