import { endOfDay, startOfDay, subDays, subYears } from "date-fns";

/**
 * Period presets used across /analytics. "7" | "30" | "90" match the
 * existing dashboard toggle (components/dashboard/PeriodToggle.tsx); "365"
 * and "custom" are new.
 */
export type DashboardPeriod = "7" | "30" | "90" | "365" | "custom";

export type DateRange = { start: Date; end: Date };

const PRESET_DAYS: Record<Exclude<DashboardPeriod, "custom">, number> = {
  "7": 7,
  "30": 30,
  "90": 90,
  "365": 365,
};

/** Bucket granularity a range should render at - daily gets noisy past ~90 days. */
export type Granularity = "day" | "week" | "month";

export function granularityFor(range: DateRange): Granularity {
  const days = Math.ceil((range.end.getTime() - range.start.getTime()) / 86_400_000);
  if (days <= 45) return "day";
  if (days <= 210) return "week";
  return "month";
}

export function presetRange(period: Exclude<DashboardPeriod, "custom">): DateRange {
  const end = endOfDay(new Date());
  const start = startOfDay(subDays(end, PRESET_DAYS[period] - 1));
  return { start, end };
}

export function customRange(startISO: string, endISO: string): DateRange {
  const start = startOfDay(new Date(startISO));
  const end = endOfDay(new Date(endISO));
  return { start, end };
}

/** The immediately-preceding range of equal length, for vs-comparison deltas. */
export function previousRange({ start, end }: DateRange): DateRange {
  const days = Math.ceil((end.getTime() - start.getTime()) / 86_400_000) + 1;
  return {
    start: startOfDay(subDays(start, days)),
    end: endOfDay(subDays(start, 1)),
  };
}

/** Same calendar window, one year earlier - for seasonal comparison. */
export function sameRangeLastYear({ start, end }: DateRange): DateRange {
  return { start: startOfDay(subYears(start, 1)), end: endOfDay(subYears(end, 1)) };
}

export function percentChange(current: number, previous: number): number {
  if (previous > 0) return ((current - previous) / previous) * 100;
  return current > 0 ? 100 : 0;
}

/** Parses `?period=` and optional `?from=&to=` search params into a DateRange. */
export function parseRangeParams(params: {
  period?: string | string[];
  from?: string | string[];
  to?: string | string[];
  compare?: string | string[];
}): { period: DashboardPeriod; range: DateRange; compareEnabled: boolean } {
  const raw = Array.isArray(params.period) ? params.period[0] : params.period;
  const compareEnabled = (Array.isArray(params.compare) ? params.compare[0] : params.compare) !== "off";

  if (raw === "custom") {
    const from = Array.isArray(params.from) ? params.from[0] : params.from;
    const to = Array.isArray(params.to) ? params.to[0] : params.to;
    if (from && to) {
      return { period: "custom", range: customRange(from, to), compareEnabled };
    }
  }

  const period: DashboardPeriod =
    raw === "7" || raw === "90" || raw === "365" ? raw : "30";
  return { period, range: presetRange(period), compareEnabled };
}
