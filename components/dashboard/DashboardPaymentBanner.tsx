"use client";

import { CreditCard, Building2, ArrowRight } from "lucide-react";
import Link from "next/link";
import PaymentMethodQuickSwitcher from "@/components/settings/PaymentMethodQuickSwitcher";

type DashboardPaymentBannerProps = {
  checkoutMethod: "stripe" | "manual";
};

export default function DashboardPaymentBanner({
  checkoutMethod,
}: DashboardPaymentBannerProps) {
  const isManual = checkoutMethod === "manual";

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
        isManual
          ? "border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-card"
          : "border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-card"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            isManual
              ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
              : "bg-primary/20 text-primary"
          }`}
        >
          {isManual ? (
            <Building2 className="h-5 w-5" />
          ) : (
            <CreditCard className="h-5 w-5" />
          )}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Store Checkout Mode
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                isManual
                  ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                  : "bg-primary/20 text-primary"
              }`}
            >
              {isManual ? "Manual E-Payment" : "Stripe Card"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isManual
              ? "Customers pay via E-Transfer / Bank and can upload payment proof for verification."
              : "Automated card payment via Stripe Checkout. Orders are confirmed instantly."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        <PaymentMethodQuickSwitcher
          initialMethod={checkoutMethod}
          compact
          className="h-8"
        />
        <Link
          href="/settings"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-accent"
        >
          Customize
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
