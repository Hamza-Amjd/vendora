"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";

import { TYPE_META } from "@/lib/campaigns/schema";
import { formatStoreDate } from "@/lib/currency";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import type { CampaignRow } from "./types";

const STATUS_STYLES: Record<CampaignRow["derivedStatus"], string> = {
  draft: "bg-muted text-muted-foreground",
  scheduled: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  live: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  paused: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  expired: "bg-muted text-muted-foreground line-through",
  archived: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: CampaignRow["derivedStatus"] }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[status]}`}>
      {status}
    </span>
  );
}

function ScheduleLabel({ campaign }: { campaign: CampaignRow }) {
  if (!campaign.startsAt && !campaign.endsAt) return <span className="text-muted-foreground">Always on</span>;
  return (
    <span className="text-xs text-muted-foreground">
      {campaign.startsAt ? formatStoreDate(campaign.startsAt) : "Now"}
      {" → "}
      {campaign.endsAt ? formatStoreDate(campaign.endsAt) : "No end"}
    </span>
  );
}

function DiscountTotalCell({ amount }: { amount: number }) {
  const { money } = useMoney();
  return <>{money(amount)}</>;
}

export function renderCampaignCard(campaign: CampaignRow) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <Link href={`/campaigns/${campaign._id}`} className="font-semibold text-foreground hover:text-primary">
          {campaign.title}
        </Link>
        <p className="text-xs text-muted-foreground">{TYPE_META[campaign.type].label}</p>
        <ScheduleLabel campaign={campaign} />
        <p className="mt-1 text-xs text-muted-foreground">
          {campaign.stats.redemptions} use{campaign.stats.redemptions === 1 ? "" : "s"} ·{" "}
          <DiscountTotalCell amount={campaign.stats.discountTotal} /> given
        </p>
      </div>
      <StatusBadge status={campaign.derivedStatus} />
    </div>
  );
}

export const columns: ColumnDef<CampaignRow>[] = [
  {
    accessorKey: "title",
    header: "Campaign",
    cell: ({ row }) => (
      <div>
        <Link href={`/campaigns/${row.original._id}`} className="font-medium text-foreground hover:text-primary">
          {row.original.title}
        </Link>
        <p className="text-xs text-muted-foreground">{row.original.name}</p>
      </div>
    ),
  },
  {
    accessorKey: "type",
    header: "Type",
    cell: ({ row }) => TYPE_META[row.original.type].label,
  },
  {
    accessorKey: "trigger",
    header: "Trigger",
    cell: ({ row }) => (row.original.trigger === "code" ? "Code" : "Automatic"),
  },
  {
    id: "schedule",
    header: "Schedule",
    cell: ({ row }) => <ScheduleLabel campaign={row.original} />,
  },
  {
    accessorKey: "priority",
    header: "Priority",
  },
  {
    id: "redemptions",
    header: "Uses",
    cell: ({ row }) => row.original.stats.redemptions,
  },
  {
    id: "discountTotal",
    header: "Given",
    cell: ({ row }) => <DiscountTotalCell amount={row.original.stats.discountTotal} />,
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => <StatusBadge status={row.original.derivedStatus} />,
  },
];
