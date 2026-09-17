"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import type { DashboardPeriod } from "@/lib/analytics/range";
import { cn } from "@/lib/utils";

const PERIODS: { value: DashboardPeriod; label: string }[] = [
  { value: "7", label: "7d" },
  { value: "30", label: "30d" },
  { value: "90", label: "90d" },
  { value: "365", label: "1y" },
];

export default function PeriodToggle({ value }: { value: DashboardPeriod }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const setPeriod = (period: DashboardPeriod) => {
    const next = new URLSearchParams(searchParams.toString());
    if (period === "30") next.delete("period");
    else next.set("period", period);
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <div className="inline-flex rounded-lg border border-border p-0.5" role="group" aria-label="Date range">
      {PERIODS.map((period) => (
        <button
          key={period.value}
          type="button"
          onClick={() => setPeriod(period.value)}
          className={cn(
            "h-8 rounded-md px-3 text-sm font-medium transition-colors",
            value === period.value
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
          )}
          aria-pressed={value === period.value}
        >
          {period.label}
        </button>
      ))}
    </div>
  );
}
