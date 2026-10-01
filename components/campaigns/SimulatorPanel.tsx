"use client";

import { useState } from "react";
import { Play, Plus, Trash } from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FormSection from "@/components/layout/FormSection";
import type { CampaignInput } from "@/lib/campaigns/schema";
import type { Quote } from "@/lib/pricing/quote";

type CartRow = { productId: string; quantity: number };

interface SimulatorPanelProps {
  /** May be unsaved — the preview endpoint runs the engine against whatever this returns right now. */
  getCampaignInput: () => CampaignInput;
  /** When editing an existing campaign, lets the preview reuse its saved id for usage-limit lookups. */
  campaignId?: string;
}

const SimulatorPanel: React.FC<SimulatorPanelProps> = ({ getCampaignInput, campaignId }) => {
  const [rows, setRows] = useState<CartRow[]>([{ productId: "", quantity: 1 }]);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Quote | null>(null);

  const updateRow = (i: number, patch: Partial<CartRow>) =>
    setRows((r) => r.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));

  const runTest = async () => {
    const items = rows.filter((r) => r.productId.trim()).map((r) => ({ id: r.productId.trim(), quantity: r.quantity }));
    if (items.length === 0) {
      toast.error("Add at least one product ID to test with.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/campaigns/preview", {
        method: "POST",
        body: JSON.stringify({
          campaign: getCampaignInput(),
          campaignId,
          cart: { items, email: email || undefined, codes: code.trim() ? [code.trim()] : undefined },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.message || "Simulation failed — check the form for errors first.");
        return;
      }
      setResult(data);
    } catch (err) {
      console.log("[campaigns_preview]", err);
      toast.error("Simulation failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormSection
      title="Test a cart"
      description="Runs the real pricing engine against this campaign (saved or not) plus every other live campaign. Product IDs come from a product's URL in Products."
    >
      <div className="space-y-2">
        {rows.map((row, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              placeholder="Product ID"
              value={row.productId}
              onChange={(e) => updateRow(i, { productId: e.target.value })}
              className="flex-1"
            />
            <Input
              type="number"
              min={1}
              value={row.quantity}
              onChange={(e) => updateRow(i, { quantity: Math.max(1, Number(e.target.value)) })}
              className="w-20"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setRows((r) => r.filter((_, idx) => idx !== i))}
              disabled={rows.length === 1}
            >
              <Trash className="h-4 w-4" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => setRows((r) => [...r, { productId: "", quantity: 1 }])}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Add product
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="text-xs font-medium text-foreground">
            Customer email (optional — needed for &quot;first order&quot; tests)
          </label>
          <Input type="email" placeholder="test@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" />
        </div>
        <div className="flex-1">
          <label className="text-xs font-medium text-foreground">Code (optional — for code-triggered campaigns)</label>
          <Input placeholder="SAVE20" value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" />
        </div>
        <Button type="button" onClick={runTest} disabled={loading} className="sm:w-auto">
          <Play className="mr-1.5 h-4 w-4" /> {loading ? "Running..." : "Run test"}
        </Button>
      </div>

      {result && (
        <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-sm">
          {result.invalid.length > 0 && (
            <p className="text-destructive">
              {result.invalid.length} item(s) couldn&apos;t be priced: {result.invalid.map((i) => i.reason).join(", ")}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Subtotal" value={result.totals.subtotal} currency={result.currency} />
            <Stat label="Merch. discount" value={result.totals.merchandiseDiscount} currency={result.currency} />
            <Stat label="Cheapest shipping" value={result.totals.cheapestShipping ?? 0} currency={result.currency} />
            <Stat label="Est. total" value={result.totals.totalBeforeTax} currency={result.currency} />
          </div>

          <div>
            <p className="font-medium text-foreground">Applied</p>
            {result.applied.length === 0 ? (
              <p className="text-muted-foreground">Nothing applied.</p>
            ) : (
              <ul className="list-inside list-disc">
                {result.applied.map((a, i) => (
                  <li key={i}>
                    {a.title} ({a.type}) — shipping saved {formatMinor(a.shippingDiscount, result.currency)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {result.rejectedCodes.length > 0 && (
            <div>
              <p className="font-medium text-foreground">Codes that didn&apos;t apply</p>
              <ul className="list-inside list-disc text-muted-foreground">
                {result.rejectedCodes.map((r, i) => (
                  <li key={i}>
                    {r.code} — {r.reason.replace(/_/g, " ")}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.progress.length > 0 && (
            <div>
              <p className="font-medium text-foreground">Why other campaigns didn&apos;t apply</p>
              <ul className="list-inside list-disc text-muted-foreground">
                {result.progress.map((p, i) => (
                  <li key={i}>{p.message}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </FormSection>
  );
};

function formatMinor(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${currency}`;
  }
}

function Stat({ label, value, currency }: { label: string; value: number; currency: string }) {
  return (
    <div className="rounded-lg border border-border bg-background p-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="font-semibold text-foreground">{formatMinor(value, currency)}</p>
    </div>
  );
}

export default SimulatorPanel;
