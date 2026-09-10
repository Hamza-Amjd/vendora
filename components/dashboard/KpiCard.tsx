import { ReactNode } from "react";
import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type KpiCardProps = {
  title: string;
  value: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  href?: string;
  className?: string;
  valueClassName?: string;
};

export default function KpiCard({
  title,
  value,
  icon,
  hint,
  href,
  className,
  valueClassName,
}: KpiCardProps) {
  const inner = (
    <>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
        <CardTitle className="text-sm font-medium text-slate-600">{title}</CardTitle>
        {icon ? <span className="text-slate-400">{icon}</span> : null}
      </CardHeader>
      <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
        <div className={cn("text-xl font-bold tracking-tight text-slate-900 sm:text-2xl", valueClassName)}>
          {value}
        </div>
        {hint ? <div className="mt-1 text-xs text-slate-500">{hint}</div> : null}
      </CardContent>
    </>
  );

  return (
    <Card className={cn("rounded-xl border-slate-200 shadow-sm", className)}>
      {href ? (
        <Link href={href} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600">
          {inner}
        </Link>
      ) : (
        inner
      )}
    </Card>
  );
}
