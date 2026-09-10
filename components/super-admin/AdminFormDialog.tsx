"use client";

import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import toast from "react-hot-toast";
import { Eye, EyeOff, Globe2, Loader2, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { AdminRole, AdminRow, StoreOption } from "./types";

const USERNAME_RE = /^[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])?$/;

const ROLE_HELP: Record<AdminRole, string> = {
  owner: "Full control of one store: catalog, orders, settings and staff.",
  staff: "Limited management of one store — no access to sensitive settings.",
  superadmin: "Full access to every store, including this Super Admin panel.",
};

function buildSchema(mode: "create" | "edit") {
  return z
    .object({
      username:
        mode === "create"
          ? z
              .string()
              .trim()
              .toLowerCase()
              .min(3, "At least 3 characters.")
              .max(32, "At most 32 characters.")
              .regex(USERNAME_RE, "Lowercase letters, numbers, dots, underscores or hyphens.")
          : z.string().optional(),
      displayName: z.string().trim().max(60, "At most 60 characters.").optional(),
      role: z.enum(["owner", "staff", "superadmin"]),
      tenantSlug: z.string().optional(),
      status: z.enum(["active", "disabled"]).optional(),
      password:
        mode === "create"
          ? z.string().min(8, "At least 8 characters.")
          : z
              .string()
              .refine((v) => v === "" || v.length >= 8, "At least 8 characters.")
              .optional(),
    })
    .refine((data) => data.role === "superadmin" || Boolean(data.tenantSlug), {
      message: "Select a store.",
      path: ["tenantSlug"],
    });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

function generatePassword(length = 14) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint32Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * chars.length);
  }
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

type AdminFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  admin?: AdminRow | null;
  stores: StoreOption[];
  isSelf: boolean;
  lockRoleAndStatus: boolean;
  lockReason?: string;
  onSaved: (admin: AdminRow) => void;
};

const AdminFormDialog = ({
  open,
  onOpenChange,
  mode,
  admin,
  stores,
  isSelf,
  lockRoleAndStatus,
  lockReason,
  onSaved,
}: AdminFormDialogProps) => {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const schema = useMemo(() => buildSchema(mode), [mode]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      username: "",
      displayName: "",
      role: "staff",
      tenantSlug: "",
      status: "active",
      password: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    setShowPassword(false);
    if (mode === "edit" && admin) {
      form.reset({
        username: admin.username,
        displayName: admin.displayName,
        role: admin.role,
        tenantSlug: admin.tenantSlug === "*" ? "" : admin.tenantSlug,
        status: admin.status,
        password: "",
      });
    } else {
      form.reset({
        username: "",
        displayName: "",
        role: "staff",
        tenantSlug: stores[0]?.slug || "",
        status: "active",
        password: "",
      });
    }
  }, [open, mode, admin, stores, form]);

  const role = form.watch("role");
  const isSuperadminRole = role === "superadmin";
  const fieldsLocked = mode === "edit" && (isSelf || lockRoleAndStatus);

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        displayName: values.displayName || "",
        role: values.role,
      };
      if (values.role !== "superadmin") payload.tenantSlug = values.tenantSlug;
      if (values.password) payload.password = values.password;

      let res: Response;
      if (mode === "create") {
        payload.username = values.username;
        res = await fetch("/api/platform/admins", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        payload.status = values.status;
        res = await fetch(`/api/platform/admins/${admin!.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Something went wrong.");
      }

      toast.success(mode === "create" ? "Admin created" : "Admin updated");
      onSaved(data);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Add a new admin" : "Edit admin"}</DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Create an account scoped to one store, or grant full superadmin access."
              : `Update @${admin?.username}'s profile, access and password.`}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {mode === "create" ? (
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. jane.doe" {...field} autoFocus />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : (
              <FormItem>
                <FormLabel>Username</FormLabel>
                <div className="flex h-10 items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500">
                  @{admin?.username}
                </div>
              </FormItem>
            )}

            <FormField
              control={form.control}
              name="displayName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display name</FormLabel>
                  <FormControl>
                    <Input placeholder="Shown instead of the username" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={fieldsLocked}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a role" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="staff">Staff</SelectItem>
                      <SelectItem value="owner">Owner</SelectItem>
                      <SelectItem value="superadmin">Superadmin</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{ROLE_HELP[field.value as AdminRole]}</p>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isSuperadminRole ? (
              <div className="flex items-center gap-2 rounded-md border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-700">
                <Globe2 className="h-4 w-4 shrink-0" />
                Superadmins aren&apos;t scoped to a single store — they see every store.
              </div>
            ) : (
              <FormField
                control={form.control}
                name="tenantSlug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Store</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={fieldsLocked}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a store" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {stores.map((store) => (
                          <SelectItem key={store.slug} value={store.slug}>
                            {store.name}
                            {store.status === "suspended" ? " (suspended)" : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {mode === "edit" && (
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2.5">
                      <div>
                        <FormLabel className="text-sm">Account active</FormLabel>
                        <p className="text-xs text-muted-foreground">
                          {fieldsLocked
                            ? lockReason || "This account can't be disabled right now."
                            : "Disabled admins can't log in until re-enabled."}
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value === "active"}
                          onCheckedChange={(checked) => field.onChange(checked ? "active" : "disabled")}
                          disabled={fieldsLocked}
                        />
                      </FormControl>
                    </div>
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{mode === "create" ? "Password" : "New password"}</FormLabel>
                  <div className="flex gap-2">
                    <FormControl>
                      <div className="relative flex-1">
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder={mode === "create" ? "At least 8 characters" : "Leave blank to keep current"}
                          className="pr-9"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          tabIndex={-1}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      title="Generate a strong password"
                      onClick={() => {
                        form.setValue("password", generatePassword(), { shouldValidate: true });
                        setShowPassword(true);
                      }}
                    >
                      <Sparkles className="h-4 w-4" />
                    </Button>
                  </div>
                  {mode === "edit" && (
                    <p className="text-xs text-muted-foreground">
                      Leave blank to keep their current password.
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" className="bg-blue-1 text-white hover:bg-blue-1/90" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {mode === "create" ? "Create admin" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default AdminFormDialog;
