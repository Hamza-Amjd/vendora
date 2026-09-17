"use client";

import NavPanel from "./NavPanel";

type SidebarProps = {
  storeName?: string;
  logoUrl?: string;
  environment?: "development" | "production";
  isSuperadmin?: boolean;
  currentStoreSlug?: string;
};

const Sidebar = ({
  storeName,
  logoUrl,
  environment = "production",
  isSuperadmin = false,
  currentStoreSlug,
}: SidebarProps) => {
  return (
    <div className="dashboard-sidebar hidden w-[270px] shrink-0 lg:block">
      <aside className="fixed left-3 top-3 z-20 flex h-[calc(100vh-1.5rem)] w-[270px] flex-col overflow-hidden rounded-2xl border border-sidebar-border bg-sidebar shadow-xl shadow-foreground/[0.03]">
        <NavPanel
          storeName={storeName}
          logoUrl={logoUrl}
          environment={environment}
          isSuperadmin={isSuperadmin}
          currentStoreSlug={currentStoreSlug}
        />
      </aside>
    </div>
  );
};

export default Sidebar;
