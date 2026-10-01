"use client";

import { useState, useEffect } from "react";
import {
  CreditCard,
  Building2,
  Check,
  AlertTriangle,
  Loader2,
  ChevronDown,
  Settings,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type PaymentMethodQuickSwitcherProps = {
  initialMethod?: "stripe" | "manual";
  compact?: boolean;
  className?: string;
  onMethodChanged?: (newMethod: "stripe" | "manual") => void;
};

export default function PaymentMethodQuickSwitcher({
  initialMethod = "stripe",
  compact = false,
  className = "",
  onMethodChanged,
}: PaymentMethodQuickSwitcherProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [currentMethod, setCurrentMethod] = useState<"stripe" | "manual">(initialMethod);
  const [selectedMethod, setSelectedMethod] = useState<"stripe" | "manual">(initialMethod);
  const [instructions, setInstructions] = useState("");
  const [isStripeConfigured, setIsStripeConfigured] = useState(true);
  const [currency, setCurrency] = useState("CAD");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync with prop when prop changes
  useEffect(() => {
    setCurrentMethod(initialMethod);
    setSelectedMethod(initialMethod);
  }, [initialMethod]);

  const loadCurrentStatus = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/settings/payment-method", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.checkoutMethod) {
          setCurrentMethod(data.checkoutMethod);
          setSelectedMethod(data.checkoutMethod);
        }
        if (data.manualPaymentInstructions) {
          setInstructions(data.manualPaymentInstructions);
        }
        setIsStripeConfigured(Boolean(data.isStripeConfigured));
        if (data.currency) setCurrency(data.currency);
      }
    } catch {
      // silently fallback to initialMethod
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      loadCurrentStatus();
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/payment-method", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkoutMethod: selectedMethod }),
      });

      if (!res.ok) {
        const error = await res.json().catch(() => null);
        throw new Error(error?.message || "Failed to update payment method");
      }

      const data = await res.json();
      setCurrentMethod(selectedMethod);
      toast.success(
        selectedMethod === "manual"
          ? "Checkout switched to Manual E-Payment (E-Transfer / Bank)"
          : "Checkout switched to Stripe (Instant Card Payment)"
      );
      if (onMethodChanged) onMethodChanged(selectedMethod);
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const isManual = currentMethod === "manual";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {compact ? (
          <button
            type="button"
            className={`group inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
              isManual
                ? "border-amber-300/60 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:border-amber-700/60 dark:text-amber-300"
                : "border-violet-300/60 bg-violet-500/10 text-violet-700 hover:bg-violet-500/20 dark:border-violet-700/60 dark:text-violet-300"
            } ${className}`}
            title="Click to toggle or configure store payment method"
          >
            {isManual ? (
              <Building2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CreditCard className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate">
              {isManual ? "E-Payment" : "Stripe"}
            </span>
            <ChevronDown className="h-3 w-3 opacity-60 transition-transform group-hover:translate-y-0.5" />
          </button>
        ) : (
          <button
            type="button"
            className={`group flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all ${
              isManual
                ? "border-amber-500/20 bg-amber-500/5 hover:border-amber-500/40 hover:bg-amber-500/10"
                : "border-primary/20 bg-primary/5 hover:border-primary/40 hover:bg-primary/10"
            } ${className}`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  isManual
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : "bg-primary/15 text-primary"
                }`}
              >
                {isManual ? (
                  <Building2 className="h-4 w-4" />
                ) : (
                  <CreditCard className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    {isManual ? "Manual E-Payment" : "Stripe Card"}
                  </span>
                  <Badge
                    variant="outline"
                    className={`h-4 px-1 text-[10px] uppercase font-bold tracking-wider ${
                      isManual
                        ? "border-amber-400 text-amber-700 dark:text-amber-300"
                        : "border-primary text-primary"
                    }`}
                  >
                    Active
                  </Badge>
                </div>
                <p className="truncate text-[11px] text-muted-foreground">
                  {isManual ? "E-Transfer / Bank Transfer" : "Instant Card Checkout"}
                </p>
              </div>
            </div>
            <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-y-0.5" />
          </button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <span>Checkout Payment Method</span>
          </DialogTitle>
          <DialogDescription>
            Switch your storefront checkout payment method in real-time. Changes take effect
            immediately for new checkout sessions.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="grid gap-3 sm:grid-cols-2">
              {/* Option 1: Stripe */}
              <div
                onClick={() => setSelectedMethod("stripe")}
                className={`relative flex cursor-pointer flex-col justify-between rounded-xl border-2 p-3.5 transition-all ${
                  selectedMethod === "stripe"
                    ? "border-primary bg-primary/[0.05] ring-1 ring-primary/20"
                    : "border-border bg-card hover:bg-accent/40"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
                        <CreditCard className="h-4 w-4" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">
                        Stripe
                      </span>
                    </div>
                    {selectedMethod === "stripe" && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Instant credit &amp; debit card processing. Orders are automatically marked
                    Paid.
                  </p>
                </div>

                <div className="mt-3 border-t border-border pt-2 text-[11px]">
                  {isStripeConfigured ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      ✓ Keys connected
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      ⚠️ Stripe keys missing
                    </span>
                  )}
                </div>
              </div>

              {/* Option 2: Manual / E-Payment */}
              <div
                onClick={() => setSelectedMethod("manual")}
                className={`relative flex cursor-pointer flex-col justify-between rounded-xl border-2 p-3.5 transition-all ${
                  selectedMethod === "manual"
                    ? "border-primary bg-primary/[0.05] ring-1 ring-primary/20"
                    : "border-border bg-card hover:bg-accent/40"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">
                        Manual E-Payment
                      </span>
                    </div>
                    {selectedMethod === "manual" && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    E-Transfer, bank wire, or mobile payment. Customers submit order &amp; upload
                    receipt.
                  </p>
                </div>

                <div className="mt-3 border-t border-border pt-2 text-[11px] text-muted-foreground">
                  <span className="text-primary font-medium">
                    ✓ Supports {currency} &amp; any region
                  </span>
                </div>
              </div>
            </div>

            {/* If Manual is chosen, display quick instructions preview */}
            {selectedMethod === "manual" && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    Current Payment Instructions
                  </span>
                  <Link
                    href="/settings"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    <Settings className="h-3 w-3" /> Customize in Settings
                  </Link>
                </div>
                <p className="mt-1 line-clamp-3 whitespace-pre-line text-muted-foreground font-sans">
                  {instructions ||
                    "No instructions set yet. Configure details in Settings > Payments."}
                </p>
              </div>
            )}

            {/* Warnings if Stripe selected without keys */}
            {selectedMethod === "stripe" && !isStripeConfigured && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Stripe is not configured yet.</p>
                  <p className="mt-0.5">
                    Your store needs Stripe API keys to accept card payments. Switch to Manual
                    E-Payment or provide your keys in platform settings.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between sm:gap-0">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground"
          >
            <Link href="/settings" onClick={() => setOpen(false)}>
              <Settings className="mr-1.5 h-3.5 w-3.5" />
              Full Payment Settings
            </Link>
          </Button>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={saving || selectedMethod === currentMethod}
              className="bg-primary text-primary-foreground min-w-28"
            >
              {saving ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              )}
              {saving ? "Saving..." : "Apply Mode"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
