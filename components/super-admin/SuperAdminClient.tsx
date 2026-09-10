"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Download,
  Filter,
  Globe2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Store,
  UserCheck,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";

import { DataTable } from "@/components/custom ui/DataTable";
import Loader from "@/components/custom ui/Loader";
import DashboardPageFrame from "@/components/layout/DashboardPageFrame";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import AdminFormDialog from "./AdminFormDialog";
import PasswordResetDialog from "./PasswordResetDialog";
import StoresTab from "./StoresTab";
import SystemHealthTab from "./SystemHealthTab";
import { getAdminColumns, renderAdminCard } from "./AdminColumns";
import type { AdminRole, AdminRow, StoreDetail } from "./types";

type SuperAdminClientProps = {
  currentUsername: string;
};

type ActiveTab = "admins" | "stores" | "system";
type RoleFilter = "all" | AdminRole;
type StatusFilter = "all" | "active" | "disabled";

const SuperAdminClient = ({ currentUsername }: SuperAdminClientProps) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>("admins");
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [stores, setStores] = useState<StoreDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters for Admins
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [storeFilter, setStoreFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  // Dialog states
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [activeAdmin, setActiveAdmin] = useState<AdminRow | null>(null);

  // Password Reset Dialog
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetTargetAdmin, setResetTargetAdmin] = useState<AdminRow | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [adminsRes, storesRes] = await Promise.all([
        fetch("/api/platform/admins"),
        fetch("/api/platform/tenants"),
      ]);

      if (!adminsRes.ok) throw new Error("Could not load administrators");
      const adminsData = await adminsRes.json();
      const storesData = storesRes.ok ? await storesRes.json() : [];

      setAdmins(Array.isArray(adminsData) ? adminsData : []);
      setStores(Array.isArray(storesData) ? storesData : []);
      if (isRefresh) toast.success("Platform data updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load platform data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const lastActiveSuperadminId = useMemo(() => {
    const activeSuperadmins = admins.filter(
      (a) => a.role === "superadmin" && a.status === "active"
    );
    return activeSuperadmins.length === 1 ? activeSuperadmins[0].id : null;
  }, [admins]);

  const storeOptions = useMemo(() => {
    const seen = new Map<string, string>();
    stores.forEach((s) => seen.set(s.slug, s.name));
    admins.forEach((a) => {
      if (!seen.has(a.tenantSlug)) seen.set(a.tenantSlug, a.storeName);
    });
    return [...seen.entries()];
  }, [admins, stores]);

  const filteredAdmins = useMemo(() => {
    const q = search.trim().toLowerCase();
    return admins.filter((a) => {
      if (q) {
        const haystack = `${a.username} ${a.displayName} ${a.storeName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (roleFilter !== "all" && a.role !== roleFilter) return false;
      if (storeFilter !== "all" && a.tenantSlug !== storeFilter) return false;
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      return true;
    });
  }, [admins, search, roleFilter, storeFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = admins.length;
    const active = admins.filter((a) => a.status === "active").length;
    const superadmins = admins.filter((a) => a.role === "superadmin").length;
    const owners = admins.filter((a) => a.role === "owner").length;
    const staff = admins.filter((a) => a.role === "staff").length;
    const disabled = admins.filter((a) => a.status === "disabled").length;
    const activeStores = stores.filter((s) => s.status === "active").length;

    return {
      total,
      active,
      disabled,
      superadmins,
      owners,
      staff,
      storesCount: stores.length,
      activeStores,
    };
  }, [admins, stores]);

  const openCreate = () => {
    setDialogMode("create");
    setActiveAdmin(null);
    setDialogOpen(true);
  };

  const openEdit = (admin: AdminRow) => {
    setDialogMode("edit");
    setActiveAdmin(admin);
    setDialogOpen(true);
  };

  const openResetPassword = (admin: AdminRow) => {
    setResetTargetAdmin(admin);
    setResetDialogOpen(true);
  };

  const upsertAdmin = (admin: AdminRow) => {
    setAdmins((prev) => {
      const exists = prev.some((a) => a.id === admin.id);
      return exists ? prev.map((a) => (a.id === admin.id ? admin : a)) : [admin, ...prev];
    });
  };

  const toggleStatus = async (admin: AdminRow) => {
    const nextStatus = admin.status === "active" ? "disabled" : "active";
    try {
      const res = await fetch(`/api/platform/admins/${admin.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Something went wrong.");
      upsertAdmin(data);
      toast.success(nextStatus === "active" ? "Admin enabled" : "Admin disabled");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  };

  const deleteAdmin = async (admin: AdminRow) => {
    try {
      const res = await fetch(`/api/platform/admins/${admin.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Failed to delete administrator.");

      setAdmins((prev) => prev.filter((a) => a.id !== admin.id));
      toast.success(`Administrator @${admin.username} deleted`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete admin.");
    }
  };

  const exportAdminsCsv = () => {
    if (admins.length === 0) {
      toast.error("No admins to export");
      return;
    }

    const headers = ["Username", "Display Name", "Role", "Store", "Store Slug", "Status", "Last Login", "Created At"];
    const rows = admins.map((a) => [
      a.username,
      `"${(a.displayName || "").replace(/"/g, '""')}"`,
      a.role,
      `"${(a.storeName || "").replace(/"/g, '""')}"`,
      a.tenantSlug,
      a.status,
      a.lastLoginAt ? new Date(a.lastLoginAt).toISOString() : "Never",
      a.createdAt ? new Date(a.createdAt).toISOString() : "",
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `vendora-admins-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Admins export downloaded");
  };

  const columns = useMemo(
    () =>
      getAdminColumns(
        currentUsername,
        lastActiveSuperadminId,
        openEdit,
        openResetPassword,
        toggleStatus,
        deleteAdmin
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentUsername, lastActiveSuperadminId]
  );

  const activeAdminIsSelf = activeAdmin?.username === currentUsername;
  const activeAdminLocked = activeAdmin?.id === lastActiveSuperadminId;

  return (
    <DashboardPageFrame
      title="Platform Super Admin"
      description="Global control-plane: manage administrators, multi-tenant store fleets, and infrastructure."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(true)}
            disabled={refreshing || loading}
            className="h-9 bg-white text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", refreshing && "animate-spin")} />
            Refresh
          </Button>

          {activeTab === "admins" && (
            <Button
              variant="outline"
              size="sm"
              onClick={exportAdminsCsv}
              disabled={loading || admins.length === 0}
              className="h-9 bg-white text-slate-700 hover:bg-slate-50 shadow-sm"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
          )}

          <Button
            className="h-9 bg-violet-600 text-white hover:bg-violet-700 shadow-sm transition-all"
            onClick={openCreate}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            New Administrator
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Top Executive KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {/* Total Admins */}
          <Card
            onClick={() => {
              setActiveTab("admins");
              setRoleFilter("all");
              setStatusFilter("all");
            }}
            className="cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border-slate-200 bg-white"
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Total Admins</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-900">{stats.total}</span>
                  <span className="text-[11px] font-semibold text-emerald-600">
                    {stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0}% active
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Users className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          {/* Superadmins */}
          <Card
            onClick={() => {
              setActiveTab("admins");
              setRoleFilter("superadmin");
            }}
            className="cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border-violet-100 bg-gradient-to-br from-violet-50/50 via-white to-white"
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-violet-700">Superadmins</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-violet-900">{stats.superadmins}</span>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-violet-500">
                    Guardians
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          {/* Store Owners */}
          <Card
            onClick={() => {
              setActiveTab("admins");
              setRoleFilter("owner");
            }}
            className="cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border-blue-100 bg-gradient-to-br from-blue-50/40 via-white to-white"
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-blue-700">Store Owners</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-blue-900">{stats.owners}</span>
                  <span className="text-[11px] text-blue-500 font-medium">Managers</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                <UserCheck className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          {/* Stores Fleet */}
          <Card
            onClick={() => setActiveTab("stores")}
            className="cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border-emerald-100 bg-gradient-to-br from-emerald-50/40 via-white to-white"
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-emerald-700">Stores Fleet</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-emerald-900">{stats.storesCount}</span>
                  <span className="text-[11px] text-emerald-600 font-medium">
                    {stats.activeStores} live
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <Store className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          {/* System Diagnostics */}
          <Card
            onClick={() => setActiveTab("system")}
            className="cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border-slate-200 bg-white"
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Platform Core</p>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-sm font-bold text-slate-800">Online</span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Activity className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tab Navigation Pill Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("admins")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all",
                activeTab === "admins"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Users className="h-3.5 w-3.5" />
              Administrators
              <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0 h-4">
                {admins.length}
              </Badge>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("stores")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all",
                activeTab === "stores"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Store className="h-3.5 w-3.5" />
              Stores Fleet
              <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0 h-4">
                {stores.length}
              </Badge>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("system")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all",
                activeTab === "system"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Activity className="h-3.5 w-3.5 text-emerald-600" />
              System Diagnostics
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <div className="flex h-6 items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 text-violet-700 font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-600" />
              <span>Signed in as @{currentUsername}</span>
            </div>
          </div>
        </div>

        {/* Tab Content */}
        {loading ? (
          <Loader />
        ) : activeTab === "admins" ? (
          <div className="space-y-4">
            {/* Admin Filter Row & Toolbar */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="sm"
                  variant={roleFilter === "all" && statusFilter === "all" ? "default" : "outline"}
                  onClick={() => {
                    setRoleFilter("all");
                    setStatusFilter("all");
                  }}
                  className={cn(
                    "h-8 text-xs rounded-lg",
                    roleFilter === "all" && statusFilter === "all"
                      ? "bg-slate-900 text-white hover:bg-slate-800"
                      : "bg-white"
                  )}
                >
                  All ({admins.length})
                </Button>

                <Button
                  size="sm"
                  variant={roleFilter === "superadmin" ? "default" : "outline"}
                  onClick={() => {
                    setRoleFilter(roleFilter === "superadmin" ? "all" : "superadmin");
                    setStatusFilter("all");
                  }}
                  className={cn(
                    "h-8 text-xs rounded-lg",
                    roleFilter === "superadmin"
                      ? "bg-violet-600 text-white hover:bg-violet-700"
                      : "bg-white text-violet-700 border-violet-200 hover:bg-violet-50"
                  )}
                >
                  Superadmins ({stats.superadmins})
                </Button>

                <Button
                  size="sm"
                  variant={roleFilter === "owner" ? "default" : "outline"}
                  onClick={() => {
                    setRoleFilter(roleFilter === "owner" ? "all" : "owner");
                    setStatusFilter("all");
                  }}
                  className={cn(
                    "h-8 text-xs rounded-lg",
                    roleFilter === "owner"
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "bg-white text-blue-700 border-blue-200 hover:bg-blue-50"
                  )}
                >
                  Store Owners ({stats.owners})
                </Button>

                <Button
                  size="sm"
                  variant={roleFilter === "staff" ? "default" : "outline"}
                  onClick={() => {
                    setRoleFilter(roleFilter === "staff" ? "all" : "staff");
                    setStatusFilter("all");
                  }}
                  className={cn(
                    "h-8 text-xs rounded-lg",
                    roleFilter === "staff"
                      ? "bg-slate-700 text-white hover:bg-slate-800"
                      : "bg-white text-slate-700 hover:bg-slate-50"
                  )}
                >
                  Staff ({stats.staff})
                </Button>

                <Button
                  size="sm"
                  variant={statusFilter === "disabled" ? "default" : "outline"}
                  onClick={() => {
                    setStatusFilter(statusFilter === "disabled" ? "all" : "disabled");
                    setRoleFilter("all");
                  }}
                  className={cn(
                    "h-8 text-xs rounded-lg",
                    statusFilter === "disabled"
                      ? "bg-amber-600 text-white hover:bg-amber-700"
                      : "bg-white text-amber-700 border-amber-200 hover:bg-amber-50"
                  )}
                >
                  Disabled ({stats.disabled})
                </Button>
              </div>

              {/* Search & Store Picker */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1 sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name, username..."
                    className="h-8 pl-8 text-xs bg-white"
                  />
                </div>

                <Select value={storeFilter} onValueChange={setStoreFilter}>
                  <SelectTrigger className="h-8 w-40 text-xs bg-white">
                    <SelectValue placeholder="Store" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All stores</SelectItem>
                    {storeOptions.map(([slug, name]) => (
                      <SelectItem key={slug} value={slug} className="text-xs">
                        {slug === "*" ? "Global (Superadmins)" : name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {(search || roleFilter !== "all" || storeFilter !== "all" || statusFilter !== "all") && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setSearch("");
                      setRoleFilter("all");
                      setStoreFilter("all");
                      setStatusFilter("all");
                    }}
                    className="h-8 text-xs text-slate-500 hover:text-slate-900"
                  >
                    Reset
                  </Button>
                )}
              </div>
            </div>

            {/* Administrators Table */}
            <DataTable
              columns={columns}
              data={filteredAdmins}
              searchKey="search"
              hideSearch
              viewStorageKey="super-admin-admins"
              emptyMessage={
                admins.length === 0
                  ? "No admin accounts exist on this platform."
                  : "No administrators match your active filters."
              }
              renderCard={(admin) =>
                renderAdminCard(
                  admin,
                  currentUsername,
                  lastActiveSuperadminId,
                  openEdit,
                  openResetPassword,
                  toggleStatus,
                  deleteAdmin
                )
              }
            />
          </div>
        ) : activeTab === "stores" ? (
          <StoresTab stores={stores} loading={loading} onRefresh={() => loadData(false)} />
        ) : (
          <SystemHealthTab />
        )}
      </div>

      {/* Admin Create / Edit Dialog */}
      <AdminFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        mode={dialogMode}
        admin={activeAdmin}
        stores={stores}
        isSelf={activeAdminIsSelf}
        lockRoleAndStatus={activeAdminLocked}
        lockReason="This is the last active superadmin — promote another admin before modifying this one."
        onSaved={upsertAdmin}
      />

      {/* Quick Password Reset Dialog */}
      <PasswordResetDialog
        open={resetDialogOpen}
        onOpenChange={setResetDialogOpen}
        admin={resetTargetAdmin}
        onSuccess={() => loadData(false)}
      />
    </DashboardPageFrame>
  );
};

export default SuperAdminClient;
