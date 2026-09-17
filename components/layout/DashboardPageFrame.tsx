"use client";

import { ReactNode } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface DashboardPageFrameProps {
  title: string;
  description?: string;
  action?: ReactNode;
  searchPlaceholder?: string;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  toolbar?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
}

const DashboardPageFrame = ({
  title,
  description,
  action,
  searchPlaceholder,
  searchQuery = "",
  onSearchChange,
  toolbar,
  children,
  contentClassName,
}: DashboardPageFrameProps) => {
  const showSearch = typeof onSearchChange === "function";

  return (
    <section className="m-1 flex min-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xl shadow-foreground/[0.03]">
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-foreground md:text-2xl">{title}</h1>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {action ? <div className="w-full shrink-0 sm:w-auto [&>button]:w-full sm:[&>button]:w-auto [&>a]:w-full sm:[&>a]:w-auto">{action}</div> : null}
      </div>

      {showSearch || toolbar ? (
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3 md:flex-row md:items-center md:justify-between">
          {showSearch ? (
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => onSearchChange?.(event.target.value)}
                placeholder={searchPlaceholder ?? `Search ${title.toLowerCase()}...`}
                className="h-10 pl-9 text-sm"
              />
            </div>
          ) : (
            <div />
          )}
          {toolbar ? <div className="flex items-center gap-2">{toolbar}</div> : null}
        </div>
      ) : null}

      <div className={cn("flex-1 overflow-auto p-5", contentClassName)}>{children}</div>
    </section>
  );
};

export default DashboardPageFrame;
