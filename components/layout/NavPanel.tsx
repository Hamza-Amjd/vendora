"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import clsx from "clsx";

import { navSections } from "@/lib/constants";
import { useLogout } from "@/lib/hooks/useLogout";
import EnvironmentBadge from "./EnvironmentBadge";

export type NavPanelProps = {
  storeName?: string;
  logoUrl?: string;
  environment?: "development" | "production";
  onNavigate?: () => void;
  compact?: boolean;
};

const isActivePath = (pathname: string, url: string) =>
  pathname === url || (url !== "/" && pathname.startsWith(url));

const NavPanel = ({
  storeName,
  logoUrl,
  environment = "production",
  onNavigate,
  compact = false,
}: NavPanelProps) => {
  const pathname = usePathname();
  const { logout, loading } = useLogout();

  return (
    <div className="flex h-full flex-col">
      <div
        className={clsx(
          "flex items-center gap-3 border-b border-slate-100",
          compact ? "px-4 py-4" : "px-5 py-5"
        )}
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-teal-500/10 to-emerald-500/5 p-1.5 shadow-sm">
          <Image
            src={logoUrl || "/vendora-icon.png"}
            alt={storeName || "Vendora"}
            width={36}
            height={36}
            className="object-contain drop-shadow-sm"
            unoptimized
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-semibold tracking-tight text-slate-900">
              {storeName || "Vendora"}
            </h1>
            <EnvironmentBadge environment={environment} />
          </div>
          <p className="text-xs text-slate-500">Admin dashboard</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navSections.map((section) => (
          <div key={section.title}>
            <h3 className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              {section.title}
            </h3>
            <ul className="space-y-1">
              {section.items.map((link) => {
                const isActive = isActivePath(pathname, link.url);
                return (
                  <li key={link.url}>
                    <Link
                      href={link.url}
                      onClick={onNavigate}
                      className={clsx(
                        "group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-all",
                        isActive
                          ? "bg-[#EFFFEF] text-green-700"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      )}
                    >
                      <span
                        className={clsx(
                          "inline-flex items-center justify-center text-base transition-colors",
                          isActive
                            ? "text-green-600"
                            : "text-slate-400 group-hover:text-slate-500"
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
        ))}
      </nav>

      <div className="border-t border-slate-100 px-3 py-3">
        <button
          type="button"
          onClick={logout}
          disabled={loading}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
          <span>{loading ? "Logging out..." : "Logout"}</span>
        </button>
      </div>
    </div>
  );
};

export default NavPanel;
