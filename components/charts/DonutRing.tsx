"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

export type DonutSegment = {
  name: string;
  value: number;
  color: string;
};

interface DonutRingProps {
  data: DonutSegment[];
  centerLabel: string;
  centerValue: string;
  /** Track color behind the segments when there's no data - a faint tint
   * of the current text color, so it stays visible against either a light
   * or a dark host surface without needing a separate light/dark class. */
  trackClassName?: string;
  size?: number;
}

/**
 * A radial "total" ring with a value centered inside it - the hero-card
 * pattern (reference: the "Total sale by unit" ring). Deliberately capped at
 * the categorical palette's first three-to-four slots per the dataviz
 * skill's scatter/donut series cap; callers pass at most 4 segments.
 */
export default function DonutRing({
  data,
  centerLabel,
  centerValue,
  trackClassName = "fill-current text-foreground/10",
  size = 180,
}: DonutRingProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const hasData = total > 0;

  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={hasData ? data : [{ name: "empty", value: 1, color: "" }]}
            dataKey="value"
            nameKey="name"
            innerRadius="72%"
            outerRadius="100%"
            paddingAngle={hasData ? 3 : 0}
            startAngle={90}
            endAngle={-270}
            stroke="none"
            isAnimationActive={false}
          >
            {hasData ? (
              data.map((segment) => (
                <Cell key={segment.name} fill={segment.color} />
              ))
            ) : (
              <Cell className={trackClassName} />
            )}
          </Pie>
          {hasData ? (
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0];
                return (
                  <div className="rounded-lg border border-border/50 bg-popover px-2.5 py-1.5 text-xs shadow-xl">
                    <span className="font-medium text-popover-foreground">{p.name}</span>
                    <span className="ml-2 text-muted-foreground">{p.value}</span>
                  </div>
                );
              }}
            />
          ) : null}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tracking-tight text-hero-foreground">{centerValue}</span>
        <span className="text-[11px] text-hero-foreground/60">{centerLabel}</span>
      </div>
    </div>
  );
}
