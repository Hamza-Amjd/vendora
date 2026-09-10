"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, Sparkles } from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminRow } from "./types";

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

type PasswordResetDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  admin: AdminRow | null;
  onSuccess?: () => void;
};

export default function PasswordResetDialog({
  open,
  onOpenChange,
  admin,
  onSuccess,
}: PasswordResetDialogProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!admin) return null;

  const handleGenerate = () => {
    const generated = generatePassword(14);
    setPassword(generated);
    setShowPassword(true);
    toast.success("Generated strong password");
  };

  const handleCopy = async () => {
    if (!password) return;
    await navigator.clipboard.writeText(password);
    toast.success("Password copied to clipboard");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/platform/admins/${admin.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not update password");

      toast.success(`Password reset for @${admin.username}`);
      setPassword("");
      onSuccess?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !loading && onOpenChange(v)}>
      <DialogContent className="max-w-md rounded-2xl p-6">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
            <KeyRound className="h-5 w-5" />
          </div>
          <DialogTitle className="text-center text-lg font-bold text-slate-900">
            Reset Password
          </DialogTitle>
          <DialogDescription className="text-center text-sm text-slate-500">
            Set a new credentials access key for{" "}
            <span className="font-semibold text-slate-800">
              {admin.displayName || admin.username}
            </span>{" "}
            (@{admin.username}).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Assigned Store:</span>
              <span className="font-medium text-slate-800">{admin.storeName}</span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-slate-400">Role:</span>
              <span className="font-semibold uppercase tracking-wider text-violet-700">
                {admin.role}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="reset-new-password" className="text-sm font-medium text-slate-700">
                New Password
              </Label>
              <button
                type="button"
                onClick={handleGenerate}
                className="flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-800 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate Strong
              </button>
            </div>

            <div className="relative">
              <Input
                id="reset-new-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter at least 8 characters"
                className="pr-10 font-mono text-sm"
                autoFocus
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {password && (
              <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                <span>Length: {password.length} chars</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="font-medium text-slate-700 hover:underline"
                >
                  Copy password
                </button>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-800">
            This will immediately overwrite their existing password and unlock the account if it was
            previously rate-limited.
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || password.length < 8}
              className="rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors"
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
