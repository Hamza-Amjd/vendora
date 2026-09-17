import { ReactNode } from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";

type KpiCardProps = {
  title: string;
  value: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  href?: string;
  className?: string;
  valueClassName?: string;
  iconClassName?: string;
};

/** A KPI tile: icon badge top-left, big bold value, small label below -
 * the bento-card pattern used across the dashboard's stat rows. */
export default function KpiCard({
  title,
  value,
  icon,
  hint,
  href,
  className,
  valueClassName,
  iconClassName,
}: KpiCardProps) {
  const inner = (
    <div className="flex flex-col gap-3 p-4 sm:p-5">
      {icon ? (
        <span
          className={cn(
            "inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-muted text-foreground",
            iconClassName
          )}
        >
          {icon}
        </span>
      ) : null}
      <div className="space-y-1">
        <div className={cn("text-2xl font-bold tracking-tight text-foreground", valueClassName)}>
          {value}
        </div>
        <p className="text-sm text-muted-foreground">{title}</p>
        {hint ? <div className="text-xs">{hint}</div> : null}
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card shadow-sm shadow-foreground/[0.02] transition-shadow",
        href && "hover:shadow-md hover:shadow-foreground/[0.04]",
        className
      )}
    >
      {href ? (
        <Link
          href={href}
          className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {inner}
        </Link>
      ) : (
        inner
      )}
    </div>
  );
}
