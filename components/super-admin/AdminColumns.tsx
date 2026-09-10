"use client";

import { ColumnDef } from "@tanstack/react-table";
import {
  Copy,
  Globe2,
  KeyRound,
  MoreHorizontal,
  Pencil,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import type { AdminRole, AdminRow } from "./types";

const AVATAR_PALETTES = [
  "bg-blue-100 text-blue-700 border-blue-200",
  "bg-emerald-100 text-emerald-700 border-emerald-200",
  "bg-amber-100 text-amber-700 border-amber-200",
  "bg-rose-100 text-rose-700 border-rose-200",
  "bg-violet-100 text-violet-700 border-violet-200",
  "bg-cyan-100 text-cyan-700 border-cyan-200",
];

function avatarPalette(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

function initials(displayName: string, username: string) {
  const source = displayName.trim() || username;
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function timeAgo(value: string | null) {
  if (!value) return "Never";
  const then = new Date(value).getTime();
  const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function fullDateTime(value: string | null) {
  if (!value) return "No record";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const ROLE_STYLES: Record<AdminRole, { label: string; className: string }> = {
  superadmin: {
    label: "Superadmin",
    className: "bg-violet-50 text-violet-700 border-violet-200 shadow-sm font-semibold",
  },
  owner: {
    label: "Store Owner",
    className: "bg-blue-50 text-blue-700 border-blue-200 font-medium",
  },
  staff: {
    label: "Staff Member",
    className: "bg-slate-100 text-slate-700 border-slate-200 font-medium",
  },
};

export function RoleBadge({ role }: { role: AdminRole }) {
  const style = ROLE_STYLES[role] || ROLE_STYLES.staff;
  return (
    <Badge variant="outline" className={cn("text-[11px] px-2 py-0.5", style.className)}>
      {style.label}
    </Badge>
  );
}

export function StoreBadge({ storeName, tenantSlug }: { storeName: string; tenantSlug: string }) {
  if (tenantSlug === "*") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50/80 px-2.5 py-0.5 text-xs font-medium text-violet-800">
        <Globe2 className="h-3 w-3 text-violet-600" />
        All stores (Global)
      </span>
    );
  }
  return (
    <div className="flex flex-col">
      <span className="text-sm font-medium text-slate-800 leading-tight">{storeName}</span>
      <span className="text-[11px] font-mono text-slate-400">/{tenantSlug}</span>
    </div>
  );
}

export function StatusBadge({ status }: { status: AdminRow["status"] }) {
  const active = status === "active";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border",
        active
          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
          : "bg-slate-100 text-slate-600 border-slate-200"
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          active ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
        )}
      />
      {active ? "Active" : "Disabled"}
    </span>
  );
}

function AdminIdentity({ admin, isSelf }: { admin: AdminRow; isSelf: boolean }) {
  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(admin.username);
    toast.success(`Copied @${admin.username}`);
  };

  return (
    <div className="flex min-w-0 items-center gap-3">
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-bold shadow-sm",
          avatarPalette(admin.username)
        )}
      >
        {initials(admin.displayName, admin.username)}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-slate-900">
            {admin.displayName || admin.username}
          </p>
          {isSelf && (
            <span className="rounded-full bg-violet-100 border border-violet-200 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-violet-700">
              You
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <span className="truncate">@{admin.username}</span>
          <button
            type="button"
            onClick={handleCopy}
            title="Copy username"
            className="text-slate-400 hover:text-slate-700 transition-colors"
          >
            <Copy className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

type RowActionsProps = {
  admin: AdminRow;
  isSelf: boolean;
  disableGuard: boolean;
  onEdit: (admin: AdminRow) => void;
  onResetPassword: (admin: AdminRow) => void;
  onToggleStatus: (admin: AdminRow) => void | Promise<void>;
  onDelete: (admin: AdminRow) => void;
};

export function RowActions({
  admin,
  isSelf,
  disableGuard,
  onEdit,
  onResetPassword,
  onToggleStatus,
  onDelete,
}: RowActionsProps) {
  const canToggle = !isSelf && !(admin.status === "active" && disableGuard);
  const toggleLabel = admin.status === "active" ? "Disable account" : "Enable account";
  const guardReason = isSelf
    ? "You can't disable your own account."
    : "This is the last active superadmin — promote another admin first.";

  const canDelete = !isSelf && !disableGuard;
  const deleteReason = isSelf
    ? "You can't delete your own account."
    : "Cannot delete the last active superadmin.";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-900 rounded-lg">
          <span className="sr-only">Open menu</span>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-xl shadow-lg">
        <DropdownMenuLabel className="text-xs text-slate-400 uppercase tracking-wider">
          Admin Management
        </DropdownMenuLabel>
        
        <DropdownMenuItem onClick={() => onEdit(admin)} className="cursor-pointer">
          <Pencil className="mr-2 h-4 w-4 text-slate-500" />
          Edit details & role
        </DropdownMenuItem>

        <DropdownMenuItem onClick={() => onResetPassword(admin)} className="cursor-pointer">
          <KeyRound className="mr-2 h-4 w-4 text-violet-600" />
          Reset password
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={async () => {
            await navigator.clipboard.writeText(admin.username);
            toast.success(`Copied @${admin.username}`);
          }}
          className="cursor-pointer"
        >
          <Copy className="mr-2 h-4 w-4 text-slate-500" />
          Copy username
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        {/* Toggle Status Item */}
        {!canToggle ? (
          <div title={guardReason}>
            <DropdownMenuItem disabled className="text-slate-400">
              <ShieldOff className="mr-2 h-4 w-4" />
              {toggleLabel}
            </DropdownMenuItem>
          </div>
        ) : admin.status === "active" ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <DropdownMenuItem
                onSelect={(e) => e.preventDefault()}
                className="cursor-pointer text-amber-600 focus:text-amber-700"
              >
                <ShieldOff className="mr-2 h-4 w-4" />
                {toggleLabel}
              </DropdownMenuItem>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-slate-900">
                  Disable {admin.displayName || admin.username}?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-slate-500 text-sm">
                  They will be signed out immediately and will not be able to log in until an active
                  superadmin re-enables this account.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
                  onClick={() => onToggleStatus(admin)}
                >
                  Disable account
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <DropdownMenuItem
            onClick={() => onToggleStatus(admin)}
            className="cursor-pointer text-emerald-600 focus:text-emerald-700"
          >
            <ShieldCheck className="mr-2 h-4 w-4" />
            {toggleLabel}
          </DropdownMenuItem>
        )}

        {/* Delete Item */}
        {!canDelete ? (
          <div title={deleteReason}>
            <DropdownMenuItem disabled className="text-slate-400">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete account
            </DropdownMenuItem>
          </div>
        ) : (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <DropdownMenuItem
                onSelect={(e) => e.preventDefault()}
                className="cursor-pointer text-red-600 focus:text-red-700"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete account
              </DropdownMenuItem>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-slate-900">
                  Delete admin account @{admin.username}?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-slate-500 text-sm">
                  This permanently removes the administrator account from the platform database.
                  This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium"
                  onClick={() => onDelete(admin)}
                >
                  Delete permanently
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function getAdminColumns(
  currentUsername: string,
  lastActiveSuperadminId: string | null,
  onEdit: (admin: AdminRow) => void,
  onResetPassword: (admin: AdminRow) => void,
  onToggleStatus: (admin: AdminRow) => void | Promise<void>,
  onDelete: (admin: AdminRow) => void
): ColumnDef<AdminRow>[] {
  return [
    {
      id: "search",
      accessorFn: (row) => `${row.username} ${row.displayName} ${row.storeName}`.toLowerCase(),
      header: "Administrator",
      cell: ({ row }) => (
        <AdminIdentity admin={row.original} isSelf={row.original.username === currentUsername} />
      ),
    },
    {
      id: "store",
      header: "Assigned Store",
      cell: ({ row }) => (
        <StoreBadge storeName={row.original.storeName} tenantSlug={row.original.tenantSlug} />
      ),
    },
    {
      id: "role",
      header: "Access Role",
      cell: ({ row }) => <RoleBadge role={row.original.role} />,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "lastLoginAt",
      header: "Last Login",
      meta: { hideOnMobile: true },
      cell: ({ row }) => (
        <span
          className="text-xs text-slate-500"
          title={fullDateTime(row.original.lastLoginAt)}
        >
          {timeAgo(row.original.lastLoginAt)}
        </span>
      ),
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <RowActions
          admin={row.original}
          isSelf={row.original.username === currentUsername}
          disableGuard={row.original.id === lastActiveSuperadminId}
          onEdit={onEdit}
          onResetPassword={onResetPassword}
          onToggleStatus={onToggleStatus}
          onDelete={onDelete}
        />
      ),
    },
  ];
}

export function renderAdminCard(
  admin: AdminRow,
  currentUsername: string,
  lastActiveSuperadminId: string | null,
  onEdit: (admin: AdminRow) => void,
  onResetPassword: (admin: AdminRow) => void,
  onToggleStatus: (admin: AdminRow) => void | Promise<void>,
  onDelete: (admin: AdminRow) => void
) {
  const isSelf = admin.username === currentUsername;
  return (
    <div className="flex items-start justify-between gap-3 p-1">
      <div className="min-w-0 flex-1 space-y-2">
        <AdminIdentity admin={admin} isSelf={isSelf} />
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <RoleBadge role={admin.role} />
          <StoreBadge storeName={admin.storeName} tenantSlug={admin.tenantSlug} />
          <StatusBadge status={admin.status} />
        </div>
        <p className="text-xs text-slate-400">
          Last login {timeAgo(admin.lastLoginAt).toLowerCase()}
        </p>
      </div>
      <RowActions
        admin={admin}
        isSelf={isSelf}
        disableGuard={admin.id === lastActiveSuperadminId}
        onEdit={onEdit}
        onResetPassword={onResetPassword}
        onToggleStatus={onToggleStatus}
        onDelete={onDelete}
      />
    </div>
  );
}
