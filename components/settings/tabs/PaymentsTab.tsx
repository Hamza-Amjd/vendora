"use client";

import { useEffect, useState } from "react";
import {
  CreditCard,
  Building2,
  Sparkles,
  Eye,
  Copy,
  Check,
  AlertTriangle,
  Smartphone,
  Wand2,
  ShieldCheck,
  RotateCcw,
  Megaphone,
} from "lucide-react";
import toast from "react-hot-toast";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { currencyMeta, formatMoney } from "@/lib/currency";
import { Callout, CardChoice, Field, Section, ToggleRow } from "./ui";
import type { TabProps } from "./types";

type ReadinessInfo = {
  orders: { total: number; missingKeys: number };
  sizedProducts: { id: string; title: string; sizes: { name: string; priceChange: number }[] }[];
};

type PresetKey = "cad_interac" | "pk_raast" | "bank_wire" | "mobile_wallet";

const PRESETS: Record<
  PresetKey,
  {
    title: string;
    description: string;
    icon: typeof Building2;
    template: string;
  }
> = {
  cad_interac: {
    title: "🇨🇦 Interac E-Transfer (Canada)",
    description: "Standard Canadian e-transfer with auto-deposit and order ID memo.",
    icon: Smartphone,
    template: `INTERAC E-TRANSFER DETAILS:
Send payment to: payments@example.com
Recipient Name: Store Management
Auto-Deposit: Enabled (No security question required)

IMPORTANT:
Please include your Order ID in the transfer message / memo.
Once sent, upload a screenshot or confirmation receipt below for fast verification.`,
  },
  pk_raast: {
    title: "🇵🇰 Raast & Pakistan E-Payment",
    description: "Instant Raast ID, Bank Account, EasyPaisa, or JazzCash details.",
    icon: Building2,
    template: `BANK & E-PAYMENT TRANSFER DETAILS:
Raast ID: 0300-1234567
Bank Name: Meezan Bank / HBL
Account Title: Store Name
Account / IBAN #: PK00MEZN0000000000000000
EasyPaisa / JazzCash: 0300-1234567 (Title: Store Name)

IMPORTANT:
Please mention your Order ID in the transaction note.
Upload the receipt / payment screenshot below so our team can approve your order.`,
  },
  bank_wire: {
    title: "🏦 Direct Bank Deposit / Wire",
    description: "Standard wire transfer, IBAN, SWIFT, and account numbers.",
    icon: Building2,
    template: `DIRECT BANK TRANSFER DETAILS:
Bank Name: Commercial Bank
Account Name: Store Corporation Ltd.
Account / IBAN #: 12345678901234
Routing / SWIFT Code: COMMUS33XXX
Branch Code: 042

IMPORTANT:
Use your Order ID as the payment reference.
Orders are processed as soon as the funds reflect in our account.`,
  },
  mobile_wallet: {
    title: "📱 Mobile Wallet / E-Transfer",
    description: "Flexible mobile wallet or electronic transfer instructions.",
    icon: Smartphone,
    template: `ELECTRONIC PAYMENT INSTRUCTIONS:
Payment Gateway / App: Transfer App / Wallet
Account / Phone / Email: pay@example.com
Beneficiary: Official Store Account

NOTE:
Enter your Order ID in the memo or reference field.
Upload your confirmation receipt to speed up order fulfillment.`,
  },
};

const PaymentsTab = ({ settings, update }: TabProps) => {
  const { checkout, region } = settings;
  const meta = currencyMeta(region.currency);
  const stripeSupportedForCurrency = meta.stripeSupported;
  const isStripeConfigured = settings.isStripeConfigured ?? false;

  const [activeSubTab, setActiveSubTab] = useState<"builder" | "raw" | "preview">("builder");
  const [copied, setCopied] = useState(false);
  const [readiness, setReadiness] = useState<ReadinessInfo | null>(null);
  const [readinessLoading, setReadinessLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/campaigns/readiness")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) setReadiness(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReadinessLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Structured builder state
  const [builderEmail, setBuilderEmail] = useState("");
  const [builderName, setBuilderName] = useState("");
  const [builderBank, setBuilderBank] = useState("");
  const [builderAccount, setBuilderAccount] = useState("");
  const [builderSwift, setBuilderSwift] = useState("");
  const [builderNotes, setBuilderNotes] = useState(
    "Please include your Order ID in the payment memo so we can verify and ship your order immediately."
  );

  const setCheckout = (patch: Partial<typeof checkout>) =>
    update({ checkout: { ...checkout, ...patch } });

  const applyPreset = (key: PresetKey) => {
    const selected = PRESETS[key];
    update({ manualPaymentInstructions: selected.template });
    toast.success(`Applied ${selected.title} template`);
  };

  const generateFromBuilder = () => {
    const lines: string[] = ["PAYMENT INSTRUCTIONS:"];
    if (builderEmail.trim()) lines.push(`Send E-Transfer / Payment to: ${builderEmail.trim()}`);
    if (builderName.trim()) lines.push(`Recipient / Account Name: ${builderName.trim()}`);
    if (builderBank.trim()) lines.push(`Bank Name: ${builderBank.trim()}`);
    if (builderAccount.trim()) lines.push(`Account / IBAN #: ${builderAccount.trim()}`);
    if (builderSwift.trim()) lines.push(`SWIFT / Branch Code: ${builderSwift.trim()}`);
    if (builderNotes.trim()) {
      lines.push("");
      lines.push("INSTRUCTIONS & NOTES:");
      lines.push(builderNotes.trim());
    }

    const compiled = lines.join("\n");
    update({ manualPaymentInstructions: compiled });
    toast.success("Generated instructions from builder details!");
  };

  const copyInstructions = () => {
    if (!settings.manualPaymentInstructions) return;
    navigator.clipboard.writeText(settings.manualPaymentInstructions).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast.success("Copied instructions to clipboard");
      },
      () => toast.error("Failed to copy")
    );
  };

  return (
    <div className="space-y-6">
      {/* Primary Payment Method Selector */}
      <Section
        title="Store checkout payment method"
        description="Select how customers pay at checkout. Easily switch between automated Stripe card processing and manual e-payments (e-transfer, bank deposit, mobile wallets)."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Stripe Option */}
          <div
            onClick={() => update({ checkoutMethod: "stripe" })}
            className={`relative flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-5 transition-all ${
              settings.checkoutMethod === "stripe"
                ? "border-primary bg-primary/[0.04] shadow-md ring-1 ring-primary/20"
                : "border-border bg-card hover:border-foreground/30 hover:bg-muted/40"
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-foreground">Stripe Checkout</h3>
                    <p className="text-xs text-muted-foreground">Credit & Debit Cards</p>
                  </div>
                </div>
                {settings.checkoutMethod === "stripe" && (
                  <span className="flex h-6 items-center rounded-full bg-primary px-2.5 text-xs font-semibold text-primary-foreground">
                    Active
                  </span>
                )}
              </div>

              <p className="text-sm text-muted-foreground">
                Instant card payment via hosted Stripe Checkout. Auto-confirms orders and issues
                receipts.
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
              {isStripeConfigured ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> API Keys Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" /> Keys Unconfigured
                </span>
              )}

              {!stripeSupportedForCurrency && (
                <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[11px] font-medium text-destructive">
                  {region.currency} unsupported by Stripe
                </span>
              )}
            </div>
          </div>

          {/* Manual / E-Payment Option */}
          <div
            onClick={() => update({ checkoutMethod: "manual" })}
            className={`relative flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-5 transition-all ${
              settings.checkoutMethod === "manual"
                ? "border-primary bg-primary/[0.04] shadow-md ring-1 ring-primary/20"
                : "border-border bg-card hover:border-foreground/30 hover:bg-muted/40"
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-foreground">
                      Manual E-Payment
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      E-Transfer / Bank / Mobile
                    </p>
                  </div>
                </div>
                {settings.checkoutMethod === "manual" && (
                  <span className="flex h-6 items-center rounded-full bg-primary px-2.5 text-xs font-semibold text-primary-foreground">
                    Active
                  </span>
                )}
              </div>

              <p className="text-sm text-muted-foreground">
                Customers receive payment instructions on checkout and can upload proof. You
                verify and fulfill directly.
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
              <span className="font-medium text-primary">
                ✓ No Stripe fees · Supports any currency (PKR, CAD, USD)
              </span>
            </div>
          </div>
        </div>

        {/* Currency incompatibility alert */}
        {!stripeSupportedForCurrency && settings.checkoutMethod === "stripe" && (
          <Callout tone="warning">
            <p className="font-semibold">Stripe does not support {region.currency} settlement.</p>
            <p className="mt-1">
              Attempting card checkout with {region.currency} will fail. We recommend switching to{" "}
              <strong>Manual E-Payment</strong> for smooth checkout in this currency.
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-2 bg-background"
              onClick={() => update({ checkoutMethod: "manual" })}
            >
              Switch to Manual E-Payment now
            </Button>
          </Callout>
        )}
      </Section>

      {/* Campaigns pricing engine */}
      <Section
        title="Pricing engine"
        description="Controls whether checkout prices the cart itself (legacy) or re-prices it server-side and evaluates Campaigns (Marketing → Campaigns)."
      >
        <CardChoice
          value={checkout.pricingMode}
          onChange={(pricingMode) => setCheckout({ pricingMode })}
          options={[
            {
              value: "legacy",
              title: "Legacy pricing",
              description: "Checkout trusts the price and shipping fee the storefront sends. Unchanged, existing behaviour.",
            },
            {
              value: "server",
              title: "Server pricing (Campaigns)",
              description: "Prices come from the product catalog; Campaigns (free shipping, discounts, etc.) apply automatically.",
            },
          ]}
        />

        {checkout.pricingMode === "server" && (
          <Callout tone="warning">
            <p className="flex items-center gap-1.5 font-semibold">
              <Megaphone className="h-4 w-4" /> Storefront-only perks stop working
            </p>
            <p className="mt-1">
              Any promo built into your storefront&apos;s code (e.g. a client-side &quot;first order free
              shipping&quot; flag) is ignored once server pricing is on — re-create it as a Campaign so it&apos;s
              enforced here instead. See docs/campaigns.md.
            </p>
          </Callout>
        )}

        {!readinessLoading && readiness && (
          <div className="space-y-2 text-xs text-muted-foreground">
            {readiness.orders.missingKeys > 0 && (
              <Callout tone="warning">
                {readiness.orders.missingKeys} of {readiness.orders.total} past orders haven&apos;t been
                matched to a customer yet — run <code className="rounded bg-muted px-1">bun scripts/backfill-order-keys.mjs</code> so
                &quot;first order&quot; campaigns see accurate history before you switch this on.
              </Callout>
            )}
            {readiness.sizedProducts.length > 0 && (
              <Callout tone="warning">
                {readiness.sizedProducts.length} product{readiness.sizedProducts.length === 1 ? "" : "s"} have a
                size price set — server pricing treats it as the size&apos;s full price (matching the product
                form), not an add-on. Double check these before switching:{" "}
                {readiness.sizedProducts
                  .slice(0, 5)
                  .map((p) => p.title)
                  .join(", ")}
                {readiness.sizedProducts.length > 5 ? `, +${readiness.sizedProducts.length - 5} more` : ""}.
              </Callout>
            )}
            {readiness.orders.missingKeys === 0 && readiness.sizedProducts.length === 0 && (
              <Callout>This store is ready to switch to server pricing.</Callout>
            )}
          </div>
        )}
      </Section>

      {/* Manual Payment Customizer & Builder (Shown whenever manual is active or for editing) */}
      {settings.checkoutMethod === "manual" && (
        <Section
          title="Manual payment customization & instructions"
          description="Tailor the instructions, bank account details, and e-transfer instructions shown to customers immediately after they place their order."
        >
          {/* Quick Preset Templates */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>One-click template presets</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {(Object.keys(PRESETS) as PresetKey[]).map((key) => {
                const p = PRESETS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPreset(key)}
                    className="flex flex-col items-start rounded-xl border border-border bg-card p-3 text-left transition hover:border-primary/50 hover:bg-accent/40"
                  >
                    <span className="text-xs font-semibold text-foreground">{p.title}</span>
                    <span className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                      {p.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Builder / Raw Text / Live Preview Tabs */}
          <div className="mt-4 rounded-2xl border border-border bg-card p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={activeSubTab === "builder" ? "default" : "outline"}
                  onClick={() => setActiveSubTab("builder")}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Wand2 className="h-3.5 w-3.5" /> Form Builder
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={activeSubTab === "raw" ? "default" : "outline"}
                  onClick={() => setActiveSubTab("raw")}
                  className="h-8 gap-1.5 text-xs"
                >
                  Text Editor
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={activeSubTab === "preview" ? "default" : "outline"}
                  onClick={() => setActiveSubTab("preview")}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Eye className="h-3.5 w-3.5" /> Customer Preview
                </Button>
              </div>

              {settings.manualPaymentInstructions && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={copyInstructions}
                  className="h-8 gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy text
                    </>
                  )}
                </Button>
              )}
            </div>

            {/* TAB 1: Structured Form Builder */}
            {activeSubTab === "builder" && (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Fill in the relevant details below and click{" "}
                  <strong>&quot;Generate instructions&quot;</strong> to compile into customer-ready text.
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-medium text-foreground">
                      E-Transfer / Recipient Email or Phone
                    </label>
                    <Input
                      placeholder="e.g. payments@yourstore.com or 0300-1234567"
                      value={builderEmail}
                      onChange={(e) => setBuilderEmail(e.target.value)}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-foreground">
                      Recipient / Account Title
                    </label>
                    <Input
                      placeholder="e.g. Truly Didas Store"
                      value={builderName}
                      onChange={(e) => setBuilderName(e.target.value)}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-foreground">
                      Bank Name (Optional)
                    </label>
                    <Input
                      placeholder="e.g. Royal Bank of Canada / Meezan Bank"
                      value={builderBank}
                      onChange={(e) => setBuilderBank(e.target.value)}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-foreground">
                      Account Number / IBAN (Optional)
                    </label>
                    <Input
                      placeholder="e.g. 0123-456789 or PK00MEZN..."
                      value={builderAccount}
                      onChange={(e) => setBuilderAccount(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground">
                    SWIFT / Branch / Routing Code (Optional)
                  </label>
                  <Input
                    placeholder="e.g. ROYCCAT2 or 042"
                    value={builderSwift}
                    onChange={(e) => setBuilderSwift(e.target.value)}
                    className="mt-1 max-w-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-foreground">
                    Custom Memo &amp; Customer Guidance
                  </label>
                  <Textarea
                    rows={2}
                    placeholder="e.g. Include your Order ID in the payment memo for quick verification."
                    value={builderNotes}
                    onChange={(e) => setBuilderNotes(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button
                    type="button"
                    onClick={generateFromBuilder}
                    className="bg-primary text-primary-foreground"
                  >
                    <Wand2 className="mr-2 h-4 w-4" />
                    Compile to Instructions
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setBuilderEmail("");
                      setBuilderName("");
                      setBuilderBank("");
                      setBuilderAccount("");
                      setBuilderSwift("");
                      setBuilderNotes("");
                    }}
                    className="text-xs text-muted-foreground"
                  >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Clear form
                  </Button>
                </div>
              </div>
            )}

            {/* TAB 2: Raw Textarea Editor */}
            {activeSubTab === "raw" && (
              <Field
                label="Directly edit instructions shown to customers"
                htmlFor="manualPaymentInstructions"
                hint="Displayed verbatim on the order confirmation screen and emailed to the buyer."
              >
                <Textarea
                  id="manualPaymentInstructions"
                  rows={9}
                  className="font-mono text-sm leading-relaxed"
                  placeholder={
                    "e.g.\nE-Transfer to: payments@example.com\n\nOr bank deposit:\nBank: Example Bank\nAccount name: Example Store\nAccount #: 000000000"
                  }
                  value={settings.manualPaymentInstructions}
                  onChange={(e) => update({ manualPaymentInstructions: e.target.value })}
                />
              </Field>
            )}

            {/* TAB 3: Live Customer Preview (Matches truly-didas-store payment-success screen) */}
            {activeSubTab === "preview" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Simulated Storefront Checkout / Confirmation View:</span>
                  <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-mono">
                    truly-didas-store /payment-success
                  </span>
                </div>

                <div className="rounded-2xl border border-border bg-slate-50/80 p-5 dark:bg-slate-900/40">
                  <div className="mx-auto max-w-lg space-y-4">
                    {/* Simulated Header */}
                    <div className="text-center">
                      <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                        <Building2 className="h-6 w-6" />
                      </div>
                      <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        Order Placed Successfully!
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Awaiting your e-transfer / bank payment verification.
                      </p>
                    </div>

                    {/* Simulated Order Summary Box */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                      <div className="flex items-center justify-between border-b pb-2 text-xs">
                        <span className="text-muted-foreground">Order ID:</span>
                        <span className="font-mono font-semibold text-foreground">#A1B2C3D4</span>
                      </div>
                      <div className="flex items-center justify-between pt-2 text-xs">
                        <span className="text-muted-foreground">Payment Status:</span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
                          Awaiting Verification
                        </span>
                      </div>
                    </div>

                    {/* Simulated Instructions Box */}
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs dark:border-amber-900/40 dark:bg-amber-950/30">
                      <p className="font-semibold text-amber-900 dark:text-amber-200">
                        Payment instructions:
                      </p>
                      <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-amber-950 dark:text-amber-100">
                        {settings.manualPaymentInstructions ||
                          "No instructions specified yet. Choose a preset template or type your bank/e-transfer details above."}
                      </pre>
                    </div>

                    {/* Proof Upload Simulation */}
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-4 text-center text-xs text-muted-foreground dark:border-slate-700 dark:bg-slate-900/50">
                      <p className="font-medium text-foreground">
                        Customer Proof Upload Form (Enabled)
                      </p>
                      <p className="text-[11px]">
                        Customers can drag &amp; drop or upload receipts directly from mobile or desktop.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Section>
      )}

      {/* Stripe Specific Configuration (Shown when Stripe is active) */}
      <Section
        title="Stripe checkout options"
        description="Controls behaviour on the Stripe Checkout page. Applies when Stripe is the active checkout method."
      >
        <ToggleRow
          label="Allow promotion codes"
          hint="Shows the discount code field at checkout."
          checked={checkout.allowPromotionCodes}
          onChange={(allowPromotionCodes) => setCheckout({ allowPromotionCodes })}
        />
        <ToggleRow
          label="Collect phone number"
          checked={checkout.collectPhoneNumber}
          onChange={(collectPhoneNumber) => setCheckout({ collectPhoneNumber })}
        />
        <ToggleRow
          label="Create an invoice for every order"
          hint="Generates a hosted Stripe invoice customers can download."
          checked={checkout.createInvoice}
          onChange={(createInvoice) => setCheckout({ createInvoice })}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Billing address" htmlFor="billingAddressCollection">
            <select
              id="billingAddressCollection"
              value={checkout.billingAddressCollection}
              onChange={(e) =>
                setCheckout({ billingAddressCollection: e.target.value as "auto" | "required" })
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="auto">Only when required</option>
              <option value="required">Always collect</option>
            </select>
          </Field>
          <Field
            label="Create Stripe customer"
            htmlFor="customerCreation"
            hint="&quot;Always&quot; keeps a customer record even for one-off guests."
          >
            <select
              id="customerCreation"
              value={checkout.customerCreation}
              onChange={(e) =>
                setCheckout({ customerCreation: e.target.value as "if_required" | "always" })
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="if_required">Only when required</option>
              <option value="always">Always</option>
            </select>
          </Field>
        </div>
      </Section>

      {/* Order limits */}
      <Section
        title="Order rules"
        description="Server-enforced limits. The storefront cannot override these."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={`Minimum order (${region.currency})`}
            htmlFor="orderMinimum"
            hint={
              checkout.orderMinimum > 0
                ? `Carts below ${formatMoney(checkout.orderMinimum, region)} are rejected.`
                : "0 disables the check."
            }
          >
            <Input
              id="orderMinimum"
              type="number"
              min={0}
              step={0.01}
              value={checkout.orderMinimum}
              onChange={(e) => setCheckout({ orderMinimum: Number(e.target.value) })}
            />
          </Field>
          <Field
            label={`Custom product minimum (${region.currency})`}
            htmlFor="customProductMinPrice"
            hint="Floor for build-your-own product orders."
          >
            <Input
              id="customProductMinPrice"
              type="number"
              min={0}
              step={0.01}
              value={checkout.customProductMinPrice}
              onChange={(e) => setCheckout({ customProductMinPrice: Number(e.target.value) })}
            />
          </Field>
        </div>
        <ToggleRow
          label="Collect shipping on custom products"
          hint="Off matches the custom-order flow: Stripe skips address and shipping rates. Turn on if a custom piece still needs to ship."
          checked={checkout.customProductCollectShipping}
          onChange={(customProductCollectShipping) => setCheckout({ customProductCollectShipping })}
        />
      </Section>

      {/* Redirect paths */}
      <Section
        title="Redirect paths"
        description="Where Stripe sends the customer afterwards, relative to your storefront URL."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Order success" htmlFor="successPath">
            <Input
              id="successPath"
              value={checkout.successPath}
              onChange={(e) => setCheckout({ successPath: e.target.value })}
            />
          </Field>
          <Field label="Order cancelled" htmlFor="cancelPath">
            <Input
              id="cancelPath"
              value={checkout.cancelPath}
              onChange={(e) => setCheckout({ cancelPath: e.target.value })}
            />
          </Field>
          <Field label="Subscription success" htmlFor="subscriptionSuccessPath">
            <Input
              id="subscriptionSuccessPath"
              value={checkout.subscriptionSuccessPath}
              onChange={(e) => setCheckout({ subscriptionSuccessPath: e.target.value })}
            />
          </Field>
          <Field label="Subscription cancelled" htmlFor="subscriptionCancelPath">
            <Input
              id="subscriptionCancelPath"
              value={checkout.subscriptionCancelPath}
              onChange={(e) => setCheckout({ subscriptionCancelPath: e.target.value })}
            />
          </Field>
          <Field label="Custom product success" htmlFor="customProductSuccessPath">
            <Input
              id="customProductSuccessPath"
              value={checkout.customProductSuccessPath}
              onChange={(e) => setCheckout({ customProductSuccessPath: e.target.value })}
            />
          </Field>
          <Field label="Custom product cancelled" htmlFor="customProductCancelPath">
            <Input
              id="customProductCancelPath"
              value={checkout.customProductCancelPath}
              onChange={(e) => setCheckout({ customProductCancelPath: e.target.value })}
            />
          </Field>
        </div>
        <Callout>
          Paths must exist on your storefront. A wrong path only breaks the redirect after
          payment — the order itself is still recorded by the webhook or manual order handler.
        </Callout>
      </Section>
    </div>
  );
};

export default PaymentsTab;
