"use client";

import { ReactNode } from "react";
import { Search, SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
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
    <section className="m-1 flex min-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-xl">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-slate-900 md:text-2xl">{title}</h1>
          {description ? <p className="text-sm text-slate-500">{description}</p> : null}
        </div>
        {action ? <div className="w-full shrink-0 sm:w-auto [&>button]:w-full sm:[&>button]:w-auto [&>a]:w-full sm:[&>a]:w-auto">{action}</div> : null}
      </div>

      {showSearch || toolbar ? (
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3 md:flex-row md:items-center md:justify-between">
          {showSearch ? (
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(event) => onSearchChange?.(event.target.value)}
                placeholder={searchPlaceholder ?? `Search ${title.toLowerCase()}...`}
                className="h-10 border-slate-200 pl-9 pr-10 text-sm focus-visible:ring-slate-900"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1.5 top-1/2 h-7 w-7 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                aria-label="Filters"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </Button>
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
