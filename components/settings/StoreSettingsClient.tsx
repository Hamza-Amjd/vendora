"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Save } from "lucide-react";
import toast from "react-hot-toast";

import EnvImportEditor from "@/components/settings/EnvImportEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { EnvImportResult } from "@/lib/platform/env-import";

type SecretState = { set: boolean; hint: string };

const EMPTY_BRANDING = { displayName: "", logoUrl: "", faviconUrl: "", primaryColor: "#0f172a" };
const EMPTY_CLOUDINARY = { cloudName: "", uploadPreset: "" };
const EMPTY_DEV = { dbName: "", storeUrl: "" };

type TenantConfig = {
  slug: string;
  name: string;
  environment: "development" | "production";
  branding: { displayName: string; logoUrl: string; faviconUrl: string; primaryColor: string };
  storeUrl: string;
  allowedOrigins: string[];
  cloudinary: { cloudName: string; uploadPreset: string };
  features: Record<string, boolean>;
  dbName: string;
  dev: { dbName: string; storeUrl: string };
  secrets: Record<string, SecretState>;
};

function normalizeConfig(raw: TenantConfig): TenantConfig {
  return {
    ...raw,
    storeUrl: raw.storeUrl || "",
    branding: { ...EMPTY_BRANDING, ...raw.branding },
    allowedOrigins: raw.allowedOrigins || [],
    cloudinary: { ...EMPTY_CLOUDINARY, ...raw.cloudinary },
    features: raw.features ?? {},
    secrets: raw.secrets || {},
    dev: { ...EMPTY_DEV, ...raw.dev },
  };
}

const FEATURE_LABELS: Record<string, string> = {
  wholesale: "Wholesale requests",
  pantryClub: "Pantry Club",
  subscriptions: "Subscriptions",
  leads: "Leads capture",
  coupons: "Coupons",
  mixAndMatch: "Mix & match products",
  bundles: "Bundle products",
};

const Section = ({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) => (
  <section className="rounded-xl border border-slate-200 bg-white p-5">
    <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
    {description ? <p className="mt-0.5 text-xs text-slate-500">{description}</p> : null}
    <div className="mt-4 space-y-4">{children}</div>
  </section>
);

const StoreSettingsClient = () => {
  const [config, setConfig] = useState<TenantConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [secretInputs, setSecretInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/platform/tenant")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load store settings"))))
      .then((data) => setConfig(normalizeConfig(data)))
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const res = await fetch("/api/platform/tenant", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: config.name,
          storeUrl: config.storeUrl,
          allowedOrigins: config.allowedOrigins,
          branding: config.branding,
          features: config.features,
          cloudinary: config.cloudinary,
          secrets: secretInputs,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Save failed");
      toast.success("Store settings saved");
      setSecretInputs({});
      const fresh = await fetch("/api/platform/tenant").then((r) => r.json());
      setConfig(normalizeConfig(fresh));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading store settings...
      </div>
    );
  }

  if (!config) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 p-4 text-sm text-red-700">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>No store is associated with this session.</span>
      </div>
    );
  }

  const set = (patch: Partial<TenantConfig>) => setConfig({ ...config, ...patch });

  const applyEnvImport = (result: EnvImportResult) => {
    if (Object.keys(result.secrets).length) {
      setSecretInputs((prev) => ({ ...prev, ...result.secrets }));
    }
    setConfig((current) => {
      if (!current) return current;
      let next = current;
      if (result.cloudinary.cloudName || result.cloudinary.uploadPreset) {
        next = {
          ...next,
          cloudinary: {
            ...next.cloudinary,
            ...(result.cloudinary.cloudName ? { cloudName: result.cloudinary.cloudName } : {}),
            ...(result.cloudinary.uploadPreset ? { uploadPreset: result.cloudinary.uploadPreset } : {}),
          },
        };
      }
      if (result.storeUrl) {
        const origin = result.storeUrl.replace(/\/$/, "");
        next = {
          ...next,
          storeUrl: result.storeUrl,
          allowedOrigins: next.allowedOrigins.length ? next.allowedOrigins : [origin],
        };
      }
      return next;
    });
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{config.slug}</p>
          <p className="text-xs text-slate-500">
            Database: <code className="rounded bg-slate-100 px-1">{config.environment === "development" ? config.dev.dbName || `${config.dbName}-dev` : config.dbName}</code>
          </p>
        </div>
        <Button onClick={save} disabled={saving} size="sm" className="cursor-pointer bg-slate-900 text-white hover:bg-slate-800 shadow-sm">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Save changes
        </Button>
      </div>

      <Section title="Identity" description="Shown in this dashboard and in customer emails.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="name">Store name</Label>
            <Input id="name" value={config.name} onChange={(e) => set({ name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="logo">Logo URL</Label>
            <Input
              id="logo"
              value={config.branding.logoUrl}
              placeholder="https://res.cloudinary.com/..."
              onChange={(e) => set({ branding: { ...config.branding, logoUrl: e.target.value } })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="storeUrl">Storefront URL</Label>
            <Input
              id="storeUrl"
              value={config.storeUrl}
              placeholder="https://example.com"
              onChange={(e) => set({ storeUrl: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="origins">Allowed origins</Label>
            <Input
              id="origins"
              value={config.allowedOrigins.join(", ")}
              placeholder="https://example.com, https://www.example.com"
              onChange={(e) => set({ allowedOrigins: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
            />
            <p className="text-[11px] text-slate-500">Only these origins may call this store&apos;s API.</p>
          </div>
        </div>
      </Section>

      <Section title="Features" description="Turn off what this store does not sell; navigation and forms follow.">
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(config.features || {}).map(([key, value]) => {
            const isChecked = Boolean(value);
            return (
              <label
                key={key}
                className={cn(
                  "flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 transition-all duration-150 select-none",
                  isChecked
                    ? "border-blue-200 bg-blue-50/40 shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300"
                )}
              >
                <div className="flex flex-col pr-2">
                  <span className={cn("text-sm font-medium", isChecked ? "text-slate-900" : "text-slate-700")}>
                    {FEATURE_LABELS[key] || key}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {isChecked ? "Active on storefront" : "Disabled"}
                  </span>
                </div>
                <Switch
                  checked={isChecked}
                  onCheckedChange={(checked) => set({ features: { ...config.features, [key]: checked } })}
                />
              </label>
            );
          })}
        </div>
      </Section>

      <Section
        title="Environment variables"
        description="Paste a .env, import the file, or edit keys one by one. Secrets stay encrypted; blank fields keep the stored value."
      >
        <EnvImportEditor
          secrets={config.secrets}
          secretInputs={secretInputs}
          onSecretChange={(key, value) => setSecretInputs((prev) => ({ ...prev, [key]: value }))}
          cloudinary={config.cloudinary}
          onCloudinaryChange={(cloudinary) => set({ cloudinary })}
          environment={config.environment}
          pendingCount={Object.values(secretInputs).filter(Boolean).length}
          onApply={applyEnvImport}
        />
      </Section>

      <Section title="Storefront API" description="Point this store's frontend at these URLs.">
        <div className="space-y-2 text-xs">
          <div className="rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
            VITE_API_URL=&lt;this dashboard&apos;s origin&gt;/api/t/{config.slug}
          </div>
          <p className="text-slate-500">
            Stripe webhooks for this store should point at{" "}
            <code className="rounded bg-slate-100 px-1">/api/t/{config.slug}/webhooks</code>.
          </p>
        </div>
      </Section>
    </div>
  );
};

export default StoreSettingsClient;
