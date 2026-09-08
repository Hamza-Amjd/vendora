"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { navLinks } from "@/lib/constants";
import { Menu, X, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import toast from "react-hot-toast";
import clsx from "clsx";

const TopBar = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const pathname = usePathname();
    const router = useRouter();

    const handleLogout = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/auth/logout", {
                method: "POST",
            });

            if (res.ok) {
                toast.success("Logged out successfully");
                router.push("/login");
                router.refresh();
            } else {
                toast.error("Logout failed");
            }
        } catch (error) {
            toast.error("Something went wrong!");
        } finally {
            setLoading(false);
        }
    };

    const toggleMenu = () => setIsOpen(!isOpen);

    return (
        <>
            <div className="dashboard-topbar sticky top-0 z-30 mb-2 flex h-14 items-center justify-between rounded-xl border border-slate-200 bg-white px-4 shadow-xl lg:hidden">
                <Button variant="ghost" size="icon" onClick={toggleMenu} aria-label="Toggle menu">
                    {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </Button>
                <Link href="/" className="flex items-center gap-2">
                    <Image src="/logo.webp" alt="logo" width={28} height={28} className="object-contain" />
                    <span className="text-sm font-semibold text-slate-900">Truly Didas</span>
                </Link>
                <div className="w-10" />
            </div>

            <div
                className={clsx(
                    "fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
                    isOpen ? "opacity-100" : "pointer-events-none opacity-0"
                )}
                onClick={() => setIsOpen(false)}
            >
                <aside
                    className={clsx(
                        "flex h-full w-72 flex-col border-r border-slate-200 bg-white shadow-2xl transition-transform duration-300",
                        isOpen ? "translate-x-0" : "-translate-x-full"
                    )}
                    onClick={(event) => event.stopPropagation()}
                >
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
                        <div className="flex items-center gap-2">
                            <Image src="/logo.webp" alt="logo" width={30} height={30} className="object-contain" />
                            <span className="font-semibold text-slate-900">Truly Didas</span>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} aria-label="Close menu">
                            <X className="h-5 w-5" />
                        </Button>
                    </div>

                    <nav className="space-y-1 px-3 py-4">
                        {navLinks.map((link) => {
                            const isActive = pathname === link.url;
                            return (
                                <Link
                                    key={link.url}
                                    href={link.url}
                                    onClick={() => setIsOpen(false)}
                                    className={clsx(
                                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                                        isActive
                                            ? "bg-green-50 text-green-700"
                                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                    )}
                                >
                                    <span className={clsx("flex h-8 w-8 items-center justify-center rounded-lg", isActive ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500")}>
                                        {link.icon}
                                    </span>
                                    <span>{link.label}</span>
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="mt-auto border-t border-slate-100 px-3 py-3">
                        <button
                            onClick={handleLogout}
                            disabled={loading}
                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                        >
                            <LogOut className="h-4 w-4" />
                            <span>{loading ? "Logging out..." : "Logout"}</span>
                        </button>
                    </div>
                </aside>
            </div>
        </>
    );
};

export default TopBar;
