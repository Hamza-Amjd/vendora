"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import clsx from "clsx";

import { Button } from "@/components/ui/button";
import EnvironmentBadge from "./EnvironmentBadge";
import NavPanel from "./NavPanel";
import NotificationBell from "./NotificationBell";
import PaymentMethodQuickSwitcher from "@/components/settings/PaymentMethodQuickSwitcher";

type TopBarProps = {
  storeName?: string;
  logoUrl?: string;
  environment?: "development" | "production";
  isSuperadmin?: boolean;
  currentStoreSlug?: string;
};

const TopBar = ({
  storeName,
  logoUrl,
  environment = "production",
  isSuperadmin = false,
  currentStoreSlug,
}: TopBarProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      <div className="dashboard-topbar sticky top-0 z-30 mb-2 flex h-14 items-center justify-between rounded-xl border border-border bg-card px-3 shadow-xl shadow-foreground/[0.03] lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsOpen((open) => !open)}
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-expanded={isOpen}
        >
          {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>

        <Link href="/" className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/15 bg-primary/[0.07] p-1">
            <Image
              src={logoUrl || "/vendora-icon.png"}
              alt={storeName || "Vendora"}
              width={24}
              height={24}
              className="object-contain"
              unoptimized
            />
          </div>
          <span className="truncate text-sm font-semibold text-foreground">
            {storeName || "Vendora"}
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <PaymentMethodQuickSwitcher compact />
          <NotificationBell />
          <EnvironmentBadge environment={environment} />
        </div>
      </div>

      <div
        className={clsx(
          "fixed inset-0 z-40 bg-foreground/45 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
          isOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
        onClick={() => setIsOpen(false)}
        aria-hidden={!isOpen}
      >
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
          className={clsx(
            "flex h-full w-[270px] flex-col overflow-hidden rounded-r-2xl border-r border-sidebar-border bg-sidebar shadow-2xl transition-transform duration-300",
            isOpen ? "translate-x-0" : "-translate-x-full"
          )}
          onClick={(event) => event.stopPropagation()}
        >
          <NavPanel
            storeName={storeName}
            logoUrl={logoUrl}
            environment={environment}
            onNavigate={() => setIsOpen(false)}
            compact
            isSuperadmin={isSuperadmin}
            currentStoreSlug={currentStoreSlug}
          />
        </aside>
      </div>
    </>
  );
};

export default TopBar;
