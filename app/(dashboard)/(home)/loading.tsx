import DashboardPageFrame from "@/components/layout/DashboardPageFrame";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function DashboardLoading() {
  return (
    <DashboardPageFrame
      title="Dashboard"
      description="Store performance · Loading..."
      contentClassName="space-y-4 p-4 sm:space-y-6 sm:p-5"
      action={
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          <Skeleton className="h-9 w-48 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-md" />
          <Skeleton className="h-9 w-32 rounded-md" />
        </div>
      }
    >
      {/* 6 KPI Bento Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm shadow-foreground/[0.02] sm:p-5"
          >
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-7 w-28 rounded-md" />
              <Skeleton className="h-4 w-20 rounded-md" />
              <Skeleton className="h-3 w-32 rounded-md" />
            </div>
          </div>
        ))}
      </div>

      {/* Middle row: Revenue Trend Chart + Hero Stat Card */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:items-stretch xl:gap-6">
        <Card className="flex h-full flex-col rounded-2xl border-border shadow-sm shadow-foreground/[0.02] xl:col-span-2">
          <CardHeader className="p-4 pb-2 sm:p-5 sm:pb-2">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40 rounded-md" />
              <Skeleton className="h-4 w-28 rounded-md" />
            </div>
          </CardHeader>
          <CardContent className="flex min-h-[280px] flex-1 flex-col justify-end p-4 pt-2 sm:p-5 sm:pt-2">
            <div className="flex h-52 w-full items-end gap-2 pt-6">
              {[40, 25, 55, 35, 70, 60, 45, 80, 65, 90, 75, 85].map((h, idx) => (
                <Skeleton
                  key={idx}
                  className="flex-1 rounded-t-sm"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="relative flex h-full flex-col justify-between rounded-2xl border border-hero-border bg-hero p-5 shadow-lg shadow-foreground/10">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-28 rounded-md" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>

          <div className="flex flex-col items-center justify-center py-6">
            <Skeleton className="h-36 w-36 rounded-full" />
          </div>

          <div className="space-y-2 border-t border-hero-border pt-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-20 rounded-md" />
              <Skeleton className="h-4 w-16 rounded-md" />
            </div>
            <Skeleton className="h-7 w-full rounded-xl" />
            <Skeleton className="h-7 w-full rounded-xl" />
          </div>
        </div>
      </div>

      {/* Bottom row: Top Products, Recent Orders, Low Stock */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3 xl:items-stretch xl:gap-6">
        {Array.from({ length: 3 }).map((_, cardIdx) => (
          <Card key={cardIdx} className="flex h-full flex-col rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
            <CardHeader className="flex shrink-0 flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
              <Skeleton className="h-5 w-28 rounded-md" />
              <Skeleton className="h-4 w-20 rounded-md" />
            </CardHeader>
            <CardContent className="space-y-3 p-4 pt-3 sm:p-5 sm:pt-3">
              {Array.from({ length: 5 }).map((_, rowIdx) => (
                <div key={rowIdx} className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-3/4 rounded-md" />
                    <Skeleton className="h-3 w-1/2 rounded-md" />
                  </div>
                  <Skeleton className="h-4 w-14 shrink-0 rounded-md" />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </DashboardPageFrame>
  );
}
