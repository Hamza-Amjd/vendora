import DashboardPageFrame from "@/components/layout/DashboardPageFrame";
import { Skeleton } from "@/components/ui/skeleton";

export default function AnalyticsLoading() {
  return (
    <DashboardPageFrame title="Analytics" description="Loading store performance…">
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      </div>
    </DashboardPageFrame>
  );
}
