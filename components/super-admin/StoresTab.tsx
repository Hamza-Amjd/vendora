"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  Filter,
  Globe2,
  LayoutGrid,
  List,
  Loader2,
  PauseCircle,
  PlayCircle,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import type { StoreDetail } from "./types";

type StoresTabProps = {
  stores: StoreDetail[];
  loading: boolean;
  onRefresh: () => void;
};

export default function StoresTab({ stores, loading, onRefresh }: StoresTabProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [switchingSlug, setSwitchingSlug] = useState<string | null>(null);
  const [pendingStatusStore, setPendingStatusStore] = useState<StoreDetail | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stores.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (q) {
        const text = `${s.name} ${s.slug} ${s.dbName} ${s.branding?.displayName || ""}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [stores, search, statusFilter]);

  const handleSwitch = async (slug: string, targetPath = "/") => {
    setSwitchingSlug(slug);
    try {
      const res = await fetch("/api/platform/switch-store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantSlug: slug }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Could not switch to that store");
      }
      toast.success(`Switched active context to ${slug}`);
      router.push(targetPath);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to switch store");
      setSwitchingSlug(null);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!pendingStatusStore) return;
    const nextStatus = pendingStatusStore.status === "active" ? "suspended" : "active";
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/platform/tenants/${pendingStatusStore.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Failed to update store status");

      toast.success(
        nextStatus === "active"
          ? `Store ${pendingStatusStore.name} is now active`
          : `Store ${pendingStatusStore.name} is now suspended`
      );
      setPendingStatusStore(null);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error updating store");
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stores by name, slug, or DB..."
              className="pl-9 h-9 bg-white text-sm"
            />
          </div>

          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="h-9 w-36 bg-white text-sm">
              <Filter className="mr-2 h-3.5 w-3.5 text-slate-400" />
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active stores</SelectItem>
              <SelectItem value="suspended">Suspended stores</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium mr-1">
            {filteredStores.length} {filteredStores.length === 1 ? "store" : "stores"} found
          </span>
          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "rounded-md p-1.5 transition-colors",
                viewMode === "grid"
                  ? "bg-slate-100 text-slate-900 shadow-sm"
                  : "text-slate-400 hover:text-slate-700"
              )}
              title="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={cn(
                "rounded-md p-1.5 transition-colors",
                viewMode === "table"
                  ? "bg-slate-100 text-slate-900 shadow-sm"
                  : "text-slate-400 hover:text-slate-700"
              )}
              title="List view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {filteredStores.length === 0 ? (
        <Card className="border-dashed py-12 text-center bg-white/70">
          <CardContent className="space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Store className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">No stores found</h3>
            <p className="text-sm text-slate-500 max-w-sm mx-auto">
              {search || statusFilter !== "all"
                ? "No stores match your current filters. Try resetting search criteria."
                : "No stores are configured on this platform yet."}
            </p>
          </CardContent>
        </Card>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredStores.map((store) => {
            const isActive = store.status === "active";
            const isSwitching = switchingSlug === store.slug;
            const logo = store.branding?.logoUrl;
            const features = Object.entries(store.features || {})
              .filter(([, enabled]) => enabled)
              .map(([key]) => key);

            return (
              <Card
                key={store.slug}
                className={cn(
                  "group relative overflow-hidden border transition-all duration-200 hover:shadow-lg bg-white",
                  isActive
                    ? "border-slate-200/80 hover:border-violet-300"
                    : "border-amber-200 bg-amber-50/20"
                )}
              >
                <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
                  {/* Top section: Brand + Status */}
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 p-1 shadow-sm">
                          {logo ? (
                            <Image
                              src={logo}
                              alt={store.name}
                              width={36}
                              height={36}
                              className="object-contain rounded-lg"
                              unoptimized
                            />
                          ) : (
                            <Store className="h-5 w-5 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="truncate font-semibold text-slate-900 text-base leading-snug group-hover:text-violet-700 transition-colors">
                            {store.name}
                          </h4>
                          <p className="truncate text-xs font-mono text-slate-400">
                            slug: {store.slug}
                          </p>
                        </div>
                      </div>

                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium shrink-0",
                          isActive
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                            : "bg-amber-50 text-amber-700 border border-amber-200/60"
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            isActive ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                          )}
                        />
                        {isActive ? "Active" : "Suspended"}
                      </span>
                    </div>

                    {/* Store Meta Row */}
                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-500 bg-slate-50/80 rounded-xl p-2.5 border border-slate-100">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Database className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate font-mono" title={store.dbName}>
                          {store.dbName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 justify-end">
                        <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>
                          {store.adminCount ?? 0} {store.adminCount === 1 ? "admin" : "admins"}
                        </span>
                      </div>
                    </div>

                    {/* Features list pills */}
                    {features.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {features.slice(0, 4).map((f) => (
                          <span
                            key={f}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 capitalize"
                          >
                            {f.replace(/([A-Z])/g, " $1")}
                          </span>
                        ))}
                        {features.length > 4 && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-400">
                            +{features.length - 4} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions Footer */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-2 text-xs text-slate-600 hover:text-slate-900"
                        onClick={() => handleSwitch(store.slug, "/settings/store")}
                        disabled={isSwitching}
                        title="Configure store settings"
                      >
                        <Settings className="h-3.5 w-3.5 mr-1" />
                        Settings
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        className={cn(
                          "h-8 px-2 text-xs",
                          isActive
                            ? "text-amber-600 hover:bg-amber-50 hover:text-amber-700"
                            : "text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                        )}
                        onClick={() => setPendingStatusStore(store)}
                        title={isActive ? "Suspend store" : "Activate store"}
                      >
                        {isActive ? (
                          <PauseCircle className="h-3.5 w-3.5" />
                        ) : (
                          <PlayCircle className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>

                    <Button
                      size="sm"
                      className="h-8 bg-slate-900 text-white hover:bg-violet-600 text-xs transition-colors"
                      onClick={() => handleSwitch(store.slug)}
                      disabled={isSwitching}
                    >
                      {isSwitching ? (
                        <>
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          Switching...
                        </>
                      ) : (
                        <>
                          Switch to Store
                          <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Store</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Database</th>
                <th className="px-4 py-3">Admins</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStores.map((store) => {
                const isActive = store.status === "active";
                const isSwitching = switchingSlug === store.slug;

                return (
                  <tr key={store.slug} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                          {store.branding?.logoUrl ? (
                            <Image
                              src={store.branding.logoUrl}
                              alt={store.name}
                              width={24}
                              height={24}
                              className="object-contain rounded"
                              unoptimized
                            />
                          ) : (
                            <Store className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                        <span className="font-medium text-slate-900">{store.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{store.slug}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{store.dbName}</td>
                    <td className="px-4 py-3 text-xs">{store.adminCount ?? 0}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
                          isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            isActive ? "bg-emerald-500" : "bg-amber-500"
                          )}
                        />
                        {isActive ? "Active" : "Suspended"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => setPendingStatusStore(store)}
                        >
                          {isActive ? "Suspend" : "Activate"}
                        </Button>
                        <Button
                          size="sm"
                          className="h-8 bg-slate-900 hover:bg-violet-600 text-xs text-white"
                          onClick={() => handleSwitch(store.slug)}
                          disabled={isSwitching}
                        >
                          {isSwitching ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            "Switch"
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Suspend / Activate Alert Dialog */}
      <AlertDialog
        open={pendingStatusStore !== null}
        onOpenChange={(v) => !updatingStatus && !v && setPendingStatusStore(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">
              {pendingStatusStore?.status === "active"
                ? `Suspend ${pendingStatusStore?.name}?`
                : `Activate ${pendingStatusStore?.name}?`}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-500">
              {pendingStatusStore?.status === "active"
                ? "Storefront APIs and merchant staff sessions will be temporarily suspended. You can re-activate the store at any time."
                : "The store will be restored to active status, allowing normal storefront and dashboard operations."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updatingStatus} className="rounded-lg">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmToggleStatus}
              disabled={updatingStatus}
              className={cn(
                "rounded-lg text-white font-medium",
                pendingStatusStore?.status === "active"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              )}
            >
              {updatingStatus && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {pendingStatusStore?.status === "active" ? "Suspend Store" : "Activate Store"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
