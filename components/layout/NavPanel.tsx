"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import clsx from "clsx";

import { navSections, superadminNavSection } from "@/lib/constants";
import { useLogout } from "@/lib/hooks/useLogout";
import EnvironmentBadge from "./EnvironmentBadge";
import NotificationBell from "./NotificationBell";
import StoreSwitcher from "./StoreSwitcher";
import ThemeToggle from "./ThemeToggle";

export type NavPanelProps = {
  storeName?: string;
  logoUrl?: string;
  environment?: "development" | "production";
  onNavigate?: () => void;
  compact?: boolean;
  isSuperadmin?: boolean;
  currentStoreSlug?: string;
};

const isPathMatching = (pathname: string, url: string, allUrls: string[]) => {
  const cleanPath = pathname.replace(/\/$/, "") || "/";
  const cleanUrl = url.replace(/\/$/, "") || "/";

  if (cleanPath === cleanUrl) return true;
  if (cleanUrl === "/") return false;

  // If another nav link provides a more specific match for this pathname,
  // do not activate this parent/broader link (e.g. /settings vs /settings/store).
  const hasMoreSpecific = allUrls.some((other) => {
    const cleanOther = other.replace(/\/$/, "") || "/";
    return (
      cleanOther !== cleanUrl &&
      cleanOther.startsWith(cleanUrl) &&
      (cleanPath === cleanOther || cleanPath.startsWith(cleanOther + "/"))
    );
  });

  if (hasMoreSpecific) return false;

  return cleanPath.startsWith(cleanUrl + "/");
};

const NavPanel = ({
  storeName,
  logoUrl,
  environment = "production",
  onNavigate,
  compact = false,
  isSuperadmin = false,
  currentStoreSlug,
}: NavPanelProps) => {
  const pathname = usePathname();
  const { logout, loading } = useLogout();
  const sections = isSuperadmin ? [...navSections, superadminNavSection] : navSections;
  const allNavUrls = useMemo(
    () => sections.flatMap((section) => section.items.map((item) => item.url)),
    [sections]
  );

  return (
    <div className="flex h-full flex-col">
      <div
        className={clsx(
          "flex items-center gap-3 border-b border-sidebar-border",
          compact ? "px-4 py-4" : "px-5 py-5"
        )}
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/15 bg-primary/[0.07] p-1.5">
          <Image
            src={logoUrl || "/vendora-icon.png"}
            alt={storeName || "Vendora"}
            width={36}
            height={36}
            className="object-contain"
            unoptimized
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
              {storeName || "Vendora"}
            </h1>
            <EnvironmentBadge environment={environment} />
          </div>
          <p className="text-xs text-muted-foreground">
            {isSuperadmin && !storeName ? "Platform · Super Admin" : "Admin dashboard"}
          </p>
        </div>
      </div>

      {isSuperadmin && (
        <div className="border-b border-sidebar-border">
          <StoreSwitcher currentSlug={currentStoreSlug} onSwitched={onNavigate} />
        </div>
      )}

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {sections.map((section) => {
          const isPlatform = section.title === "Platform";
          return (
            <div
              key={section.title}
              className={isPlatform ? "border-t border-sidebar-border pt-4" : undefined}
            >
              <h3 className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/80">
                {section.title}
              </h3>
              <ul className="space-y-1">
                {section.items.map((link) => {
                  const isActive = isPathMatching(pathname, link.url, allNavUrls);
                  return (
                    <li key={link.url}>
                      <Link
                        href={link.url}
                        onClick={onNavigate}
                        className={clsx(
                          "group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors",
                          isActive
                            ? isPlatform
                              ? "bg-violet-500/10 text-violet-600 dark:text-violet-400"
                              : "bg-sidebar-accent text-sidebar-accent-foreground"
                            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                        )}
                      >
                        <span
                          className={clsx(
                            "inline-flex items-center justify-center text-base transition-colors",
                            isActive
                              ? isPlatform
                                ? "text-violet-600 dark:text-violet-400"
                                : "text-sidebar-accent-foreground"
                              : "text-muted-foreground/70 group-hover:text-foreground"
                          )}
                        >
                          {link.icon}
                        </span>
                        <span className="flex-1">{link.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="flex items-center gap-2 border-t border-sidebar-border px-3 py-3">
        <button
          type="button"
          onClick={logout}
          disabled={loading}
          className="flex flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
          <span>{loading ? "Logging out..." : "Logout"}</span>
        </button>
        <NotificationBell />
        <ThemeToggle className="shrink-0 text-muted-foreground" />
      </div>
    </div>
  );
};

export default NavPanel;
