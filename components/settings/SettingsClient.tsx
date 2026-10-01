"use client";

import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { DEFAULT_STORE_CONFIG, normalizeStoreConfig } from "@/lib/store-config";
import GeneralTab from "./tabs/GeneralTab";
import PantryClubTab from "./tabs/PantryClubTab";
import PaymentsTab from "./tabs/PaymentsTab";
import RegionalTab from "./tabs/RegionalTab";
import ShippingTab from "./tabs/ShippingTab";
import TaxTab from "./tabs/TaxTab";
import WholesaleTab from "./tabs/WholesaleTab";
import type { StoreSettings, TabProps } from "./tabs/types";

const TABS: { id: string; label: string; Component: React.ComponentType<TabProps> }[] = [
  { id: "general", label: "General", Component: GeneralTab },
  { id: "regional", label: "Regional", Component: RegionalTab },
  { id: "payments", label: "Payments", Component: PaymentsTab },
  { id: "shipping", label: "Shipping", Component: ShippingTab },
  { id: "tax", label: "Tax", Component: TaxTab },
  { id: "pantry-club", label: "Pantry Club", Component: PantryClubTab },
  { id: "wholesale", label: "Wholesale", Component: WholesaleTab },
];

const EMPTY: StoreSettings = {
  ...DEFAULT_STORE_CONFIG,
  bannerMessage: "",
  showBanner: false,
  expectedShipDateDefault: "",
  siteRating: 4.9,
  siteReviewCount: 120,
  manualPaymentInstructions: "",
  pantryClubPlanName: "Pantry Club",
  pantryClubPrice: 0,
  isStripeConfigured: false,
};

/** The API returns the raw document plus a defaulted `resolved` view. */
function toSettings(raw: any): StoreSettings {
  const resolved = raw?.resolved ?? normalizeStoreConfig(raw);
  return {
    ...resolved,
    bannerMessage: raw?.bannerMessage ?? EMPTY.bannerMessage,
    showBanner: Boolean(raw?.showBanner),
    expectedShipDateDefault: raw?.expectedShipDateDefault ?? "",
    siteRating: raw?.siteRating ?? EMPTY.siteRating,
    siteReviewCount: raw?.siteReviewCount ?? EMPTY.siteReviewCount,
    manualPaymentInstructions: raw?.manualPaymentInstructions ?? "",
    pantryClubPlanName: raw?.pantryClubPlanName ?? EMPTY.pantryClubPlanName,
    pantryClubPrice: raw?.pantryClubPrice ?? 0,
    isStripeConfigured: Boolean(raw?.isStripeConfigured),
  };
}

const SettingsClient = () => {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState(TABS[0].id);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load settings"))))
      .then((data) => setSettings(toSettings(data)))
      .catch((e) => toast.error(e instanceof Error ? e.message : "Could not load settings"))
      .finally(() => setLoading(false));
  }, []);

  const update = (patch: Partial<StoreSettings>) =>
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev));

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) {
        const message = await res.json().then((b) => b?.message).catch(() => null);
        throw new Error(message || "Failed to update settings");
      }
      setSettings(toSettings(await res.json()));
      toast.success("Settings updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const ActiveTab = TABS.find((t) => t.id === active)?.Component ?? GeneralTab;

  return (
    <div className="space-y-6 p-6 md:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-heading2-bold">Store Settings</p>
          <p className="text-muted-foreground">
            How this store sells: currency, checkout, shipping and tax.
          </p>
        </div>
        <Button
          onClick={save}
          disabled={saving}
          className="h-11 min-w-40"
        >
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          {saving ? "Saving..." : "Save changes"}
        </Button>
      </div>

      <Separator className="bg-grey-1" />

      <div className="flex flex-wrap gap-1 border-b border-border">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActive(tab.id)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              active === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="max-w-3xl">
        <ActiveTab settings={settings} update={update} />
      </div>
    </div>
  );
};

export default SettingsClient;
