import DashboardPageFrame from "@/components/layout/DashboardPageFrame";

const Block = ({ className }: { className: string }) => (
  <div className={`animate-pulse rounded-xl bg-slate-100 ${className}`} />
);

export default function DashboardLoading() {
  return (
    <DashboardPageFrame title="Dashboard" description="Loading store performance…">
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Block key={i} className="h-28" />
          ))}
        </div>
        <Block className="h-64 sm:h-80" />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Block className="h-64" />
          <Block className="h-64" />
        </div>
      </div>
    </DashboardPageFrame>
  );
}
