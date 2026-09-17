"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface DetailPageShellProps {
  title: ReactNode;
  subtitle?: string;
  backHref: string;
  backLabel?: string;
  actions?: ReactNode;
  children: ReactNode;
  maxWidthClass?: string;
  className?: string;
}

const DetailPageShell = ({
  title,
  subtitle,
  backHref,
  backLabel = "Back",
  actions,
  children,
  maxWidthClass = "max-w-7xl",
  className,
}: DetailPageShellProps) => {
  return (
    <section
      className={cn(
        "m-1 flex min-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xl shadow-foreground/[0.03]",
        className
      )}
    >
      <div className="flex-1 overflow-y-auto">
        <div className={cn("mx-auto space-y-6 px-4 py-6 pb-28 sm:px-6 sm:pb-6", maxWidthClass)}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <Link
                href={backHref}
                className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label={backLabel}
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
              <div>
                <div className="text-2xl font-bold tracking-tight text-foreground">{title}</div>
                {subtitle ? (
                  <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
                ) : null}
              </div>
            </div>
            {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pt-1">{actions}</div> : null}
          </div>
          {children}
        </div>
      </div>
    </section>
  );
};

export default DetailPageShell;
