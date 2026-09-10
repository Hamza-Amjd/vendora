import { ReactNode } from "react";

import { cn } from "@/lib/utils";

type StickyFormActionsProps = {
  children: ReactNode;
  className?: string;
};

const StickyFormActions = ({ children, className }: StickyFormActionsProps) => {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 -mx-4 mt-6 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-white/80 sm:-mx-0 sm:px-0",
        className
      )}
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:gap-3">{children}</div>
    </div>
  );
};

export default StickyFormActions;
