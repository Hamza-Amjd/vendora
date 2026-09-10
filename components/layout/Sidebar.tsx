"use client";

import NavPanel from "./NavPanel";

type SidebarProps = {
  storeName?: string;
  logoUrl?: string;
  environment?: "development" | "production";
};

const Sidebar = ({ storeName, logoUrl, environment = "production" }: SidebarProps) => {
  return (
    <div className="dashboard-sidebar hidden w-[270px] shrink-0 lg:block">
      <aside className="fixed left-3 top-3 z-20 flex h-[calc(100vh-1.5rem)] w-[270px] flex-col overflow-hidden rounded-2xl border border-slate-200/60 bg-white shadow-xl">
        <NavPanel storeName={storeName} logoUrl={logoUrl} environment={environment} />
      </aside>
    </div>
  );
};

export default Sidebar;
