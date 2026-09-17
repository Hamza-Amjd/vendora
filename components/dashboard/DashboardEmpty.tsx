"use client";

import { ReactNode } from "react";

import { cn } from "@/lib/utils";

type DashboardEmptyProps = {
  message: string;
  action?: ReactNode;
  className?: string;
};

export default function DashboardEmpty({ message, action, className }: DashboardEmptyProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-dashed border-border px-4 py-10 text-center",
        className
      )}
    >
      <p className="text-sm text-muted-foreground">{message}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
