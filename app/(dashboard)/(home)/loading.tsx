import DashboardPageFrame from "@/components/layout/DashboardPageFrame";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <DashboardPageFrame title="Dashboard" description="Loading store performance…">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-6">
        <div className="space-y-4 xl:col-span-2 xl:space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
        <Skeleton className="h-full min-h-[420px] rounded-2xl xl:col-span-1" />
      </div>
    </DashboardPageFrame>
  );
}
