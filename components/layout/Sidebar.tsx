"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { navSections } from "@/lib/constants";
import { LogOut, Store } from "lucide-react";
import toast from "react-hot-toast";
import { useState } from "react";
import clsx from "clsx";
import EnvironmentBadge from "./EnvironmentBadge";

type SidebarProps = {
    storeName?: string;
    logoUrl?: string;
    environment?: "development" | "production";
};

const Sidebar = ({ storeName, logoUrl, environment = "production" }: SidebarProps) => {
    const pathname = usePathname();
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    const handleLogout = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/auth/logout", { method: "POST" });
            if (res.ok) {
                toast.success("Logged out successfully");
                router.push("/login");
                router.refresh();
            } else {
                toast.error("Logout failed");
            }
        } catch {
            toast.error("Something went wrong!");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="dashboard-sidebar hidden w-[270px] shrink-0 lg:block">
            <aside className="fixed left-3 top-3 z-20 flex h-[calc(100vh-1.5rem)] w-[270px] flex-col overflow-hidden rounded-2xl border border-slate-200/60 bg-white shadow-xl">
                <div className="flex h-full flex-col">
                    <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/10 via-teal-500/10 to-emerald-500/5 border border-emerald-500/20 p-1.5 shadow-sm">
                            <Image
                                src={logoUrl || "/vendora-icon.png"}
                                alt="Vendora"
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
                                        const isActive =
                                            pathname === link.url ||
                                            (link.url !== "/" && pathname.startsWith(link.url));

                                        return (
                                            <li key={link.url}>
                                                <Link
                                                    href={link.url}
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
                            onClick={handleLogout}
                            disabled={loading}
                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                        >
                            <LogOut className="h-4 w-4" />
                            <span>{loading ? "Logging out..." : "Logout"}</span>
                        </button>
                    </div>
                </div>
            </aside>
        </div>
    );
};

export default Sidebar;
