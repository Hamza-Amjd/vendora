"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { CldUploadWidget } from "next-cloudinary";
import { AlertCircle, Loader2, Palette, Save, Trash, UploadCloud } from "lucide-react";
import toast from "react-hot-toast";

import EnvImportEditor from "@/components/settings/EnvImportEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { EnvImportResult } from "@/lib/platform/env-import";
import {
  DEFAULT_PRODUCT_FIELD_KEYS,
  PRODUCT_FIELDS,
  isProductFieldEnabled,
} from "@/lib/product-fields";

type SecretState = { set: boolean; hint: string };

const EMPTY_BRANDING = { displayName: "", logoUrl: "", faviconUrl: "", primaryColor: "#0f172a", headerTextColor: "#ffffff", slogan: "" };
const EMPTY_CLOUDINARY = { cloudName: "", uploadPreset: "" };
const EMPTY_DEV = { dbName: "", storeUrl: "" };

function secureUrlFromUpload(result: unknown): string | undefined {
  if (!result || typeof result !== "object") return undefined;
  const info = (result as { info?: unknown }).info;
  if (!info || typeof info !== "object") return undefined;
  const url = (info as { secure_url?: unknown }).secure_url;
  return typeof url === "string" && url.length > 0 ? url : undefined;
}

type TenantConfig = {
  slug: string;
  name: string;
  environment: "development" | "production";
  branding: { displayName: string; logoUrl: string; faviconUrl: string; primaryColor: string; headerTextColor: string; slogan: string };
  storeUrl: string;
  allowedOrigins: string[];
  cloudinary: { cloudName: string; uploadPreset: string };
  features: Record<string, boolean>;
  productFields: string[];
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
    productFields: raw.productFields ?? [],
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
  <section className="rounded-xl border border-border bg-card p-5">
    <h2 className="text-sm font-semibold text-foreground">{title}</h2>
    {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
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
          productFields: config.productFields,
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
      <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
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
      <div className="flex items-center justify-between rounded-xl border border-border bg-card px-5 py-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{config.slug}</p>
          <p className="text-xs text-muted-foreground">
            Database: <code className="rounded bg-muted px-1">{config.environment === "development" ? config.dev.dbName || `${config.dbName}-dev` : config.dbName}</code>
          </p>
        </div>
        <Button onClick={save} disabled={saving} size="sm" className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Save changes
        </Button>
      </div>

      <Section title="Identity" description="Shown in this dashboard and in customer emails.">
        <div className="space-y-5">
          {/* Interactive WYSIWYG Email & Brand Header Card */}
          {(() => {
            const isDarkText = config.branding.headerTextColor === "#000000";
            return (
              <div
                className="relative overflow-hidden rounded-xl shadow-md transition-colors duration-200 border border-black/10"
                style={{ backgroundColor: config.branding.primaryColor || "#0f172a" }}
              >
                {/* Top Toolbar inside the preview banner */}
                <div
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b backdrop-blur-xs transition-colors",
                    isDarkText
                      ? "border-black/15 bg-white/20 text-slate-900"
                      : "border-white/10 bg-black/15 text-white/90"
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide">
                    <Palette className="h-3.5 w-3.5" />
                    <span>Interactive Email Header & Brand Theme</span>
                  </div>

                  {/* Color controls directly on the header */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className={cn("text-[11px] font-medium hidden sm:inline", isDarkText ? "text-black/70" : "text-white/70")}>
                        Color:
                      </span>
                      {[
                        { name: "Slate", hex: "#0f172a" },
                        { name: "Indigo", hex: "#4f46e5" },
                        { name: "Blue", hex: "#2563eb" },
                        { name: "Emerald", hex: "#059669" },
                        { name: "Rose", hex: "#e11d48" },
                        { name: "Amber", hex: "#d97706" },
                        { name: "Brown", hex: "#5d4037" },
                      ].map((preset) => (
                        <button
                          key={preset.hex}
                          type="button"
                          title={preset.name}
                          onClick={() => set({ branding: { ...config.branding, primaryColor: preset.hex } })}
                          className={cn(
                            "h-5 w-5 rounded-full border border-white/40 cursor-pointer shadow-xs transition-all hover:scale-125 focus:outline-none",
                            config.branding.primaryColor === preset.hex ? "ring-2 ring-white scale-110" : "opacity-85 hover:opacity-100"
                          )}
                          style={{ backgroundColor: preset.hex }}
                        />
                      ))}
                    </div>

                    {/* Color Picker & Hex input */}
                    <div className={cn("flex items-center gap-1.5 ml-1 pl-2 border-l", isDarkText ? "border-black/20" : "border-white/20")}>
                      <label htmlFor="bannerColorPicker" className="cursor-pointer" title="Open color picker">
                        <input
                          type="color"
                          id="bannerColorPicker"
                          value={config.branding.primaryColor || "#0f172a"}
                          onChange={(e) => set({ branding: { ...config.branding, primaryColor: e.target.value } })}
                          className="h-6 w-6 rounded-md border border-white/40 cursor-pointer p-0 bg-transparent shadow-xs"
                        />
                      </label>
                      <input
                        type="text"
                        value={config.branding.primaryColor || "#0f172a"}
                        onChange={(e) => set({ branding: { ...config.branding, primaryColor: e.target.value } })}
                        className={cn(
                          "h-6 w-20 rounded text-[11px] font-mono px-1.5 border focus:outline-none uppercase",
                          isDarkText
                            ? "bg-white/40 text-black border-black/25 focus:border-black"
                            : "bg-black/25 text-white border-white/25 focus:border-white"
                        )}
                        placeholder="#0F172A"
                      />
                    </div>

                    {/* Text Color Selector: White or Black */}
                    <div className={cn("flex items-center gap-1.5 ml-1 pl-2 border-l", isDarkText ? "border-black/20" : "border-white/20")}>
                      <span className={cn("text-[11px] font-medium hidden md:inline", isDarkText ? "text-black/75" : "text-white/70")}>
                        Text:
                      </span>
                      <div
                        className={cn(
                          "flex items-center rounded-md p-0.5 border shadow-2xs",
                          isDarkText ? "bg-black/15 border-black/20" : "bg-black/30 border-white/20"
                        )}
                      >
                        <button
                          type="button"
                          title="Set header text to White"
                          onClick={() => set({ branding: { ...config.branding, headerTextColor: "#ffffff" } })}
                          className={cn(
                            "flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer",
                            !isDarkText
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-white/75 hover:text-white"
                          )}
                        >
                          <span className="h-2.5 w-2.5 rounded-full bg-white border border-slate-300" />
                          White
                        </button>
                        <button
                          type="button"
                          title="Set header text to Black"
                          onClick={() => set({ branding: { ...config.branding, headerTextColor: "#000000" } })}
                          className={cn(
                            "flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer",
                            isDarkText
                              ? "bg-slate-950 text-white shadow-xs"
                              : "text-white/75 hover:text-white"
                          )}
                        >
                          <span className="h-2.5 w-2.5 rounded-full bg-black border border-slate-600" />
                          Black
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* In-place Editable Store Name & Slogan inside the header banner */}
                <div className="px-6 py-8 sm:py-10 flex flex-col items-center text-center">
                  {config.branding.logoUrl ? (
                    <div className="mb-3 relative h-12 w-32 shrink-0">
                      <Image
                        src={config.branding.logoUrl}
                        alt="Logo preview"
                        fill
                        sizes="128px"
                        className="object-contain filter drop-shadow-sm"
                      />
                    </div>
                  ) : null}

                  {/* Editable Name */}
                  <div className="w-full max-w-md relative group">
                    <input
                      type="text"
                      value={config.name}
                      onChange={(e) => set({ name: e.target.value, branding: { ...config.branding, displayName: e.target.value } })}
                      placeholder="STORE NAME"
                      className={cn(
                        "w-full text-center bg-transparent border-b-2 border-dashed font-bold text-2xl sm:text-3xl tracking-wider uppercase transition-colors outline-none py-1 cursor-text",
                        isDarkText
                          ? "text-slate-950 border-black/25 hover:border-black/60 focus:border-black placeholder:text-black/40"
                          : "text-white border-white/25 hover:border-white/60 focus:border-white placeholder:text-white/40"
                      )}
                    />
                    <span
                      className={cn(
                        "opacity-0 group-hover:opacity-100 transition-opacity text-[10px] block mt-0.5 font-medium",
                        isDarkText ? "text-black/70" : "text-white/70"
                      )}
                    >
                      ✏️ Click to edit store name
                    </span>
                  </div>

                  {/* Editable Slogan */}
                  <div className="w-full max-w-md relative group mt-2">
                    <input
                      type="text"
                      value={config.branding.slogan || ""}
                      onChange={(e) => set({ branding: { ...config.branding, slogan: e.target.value } })}
                      placeholder="Click here to type store slogan / tagline..."
                      className={cn(
                        "w-full text-center bg-transparent border-b border-dashed text-sm tracking-wide transition-colors outline-none py-1 cursor-text",
                        isDarkText
                          ? "text-slate-900 border-black/20 hover:border-black/50 focus:border-black placeholder:text-black/45"
                          : "text-white/90 border-white/20 hover:border-white/50 focus:border-white placeholder:text-white/45"
                      )}
                    />
                    <span
                      className={cn(
                        "opacity-0 group-hover:opacity-100 transition-opacity text-[10px] block mt-0.5 font-medium",
                        isDarkText ? "text-black/70" : "text-white/70"
                      )}
                    >
                      ✏️ Click to edit slogan (shown directly in customer email headers)
                    </span>
                  </div>
                </div>

                {/* Email sample button preview */}
                <div
                  className={cn(
                    "px-6 py-2.5 border-t flex items-center justify-between text-xs transition-colors",
                    isDarkText
                      ? "bg-black/10 border-black/10 text-black/80"
                      : "bg-black/15 border-white/10 text-white/80"
                  )}
                >
                  <span className={cn("text-[11px]", isDarkText ? "text-black/70" : "text-white/60")}>
                    Email Action Button Style:
                  </span>
                  <span
                    className={cn(
                      "px-3 py-1 rounded-md font-semibold text-xs shadow-xs",
                      isDarkText
                        ? "bg-slate-950 text-white"
                        : "bg-white text-slate-900"
                    )}
                  >
                    View Order &rarr;
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Storefront URL, Allowed Origins & Logo below banner */}
          <div className="grid gap-4 sm:grid-cols-2 pt-1">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="storeUrl">Storefront URL</Label>
              <Input
                id="storeUrl"
                value={config.storeUrl}
                placeholder="https://example.com"
                onChange={(e) => set({ storeUrl: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="origins">Allowed origins</Label>
              <Input
                id="origins"
                value={config.allowedOrigins.join(", ")}
                placeholder="https://example.com, https://www.example.com"
                onChange={(e) => set({ allowedOrigins: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
              />
              <p className="text-[11px] text-muted-foreground">Only these origins may call this store&apos;s API.</p>
            </div>

            {/* Logo Field with Cloudinary Upload & Preview */}
            <div className="space-y-2 sm:col-span-2 pt-3 border-t border-border">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="logo" className="text-sm font-semibold text-foreground">Store Logo</Label>
                  <p className="text-[11px] text-muted-foreground">Appears on invoices, customer receipts, and email headers.</p>
                </div>
                <CldUploadWidget
                  uploadPreset={config.cloudinary.uploadPreset || "preset"}
                  options={{
                    sources: ["local", "url", "camera"],
                    multiple: false,
                    maxFiles: 1,
                  }}
                  onSuccess={(result) => {
                    const url = secureUrlFromUpload(result);
                    if (url) {
                      set({ branding: { ...config.branding, logoUrl: url } });
                      toast.success("Logo uploaded successfully");
                    }
                  }}
                  onQueuesEnd={(_result, { widget }) => {
                    widget?.close();
                  }}
                >
                  {({ open }) => (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!open}
                      onClick={() => open()}
                      className="cursor-pointer text-xs shadow-2xs h-8"
                    >
                      <UploadCloud className="mr-1.5 h-3.5 w-3.5 text-blue-600" />
                      Upload Logo
                    </Button>
                  )}
                </CldUploadWidget>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center mt-2">
                {config.branding.logoUrl ? (
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted shadow-2xs group">
                    <Image
                      src={config.branding.logoUrl}
                      alt="Store logo preview"
                      fill
                      sizes="56px"
                      className="object-contain p-1"
                    />
                    <button
                      type="button"
                      onClick={() => set({ branding: { ...config.branding, logoUrl: "" } })}
                      className="absolute right-0.5 top-0.5 rounded-full bg-red-600 p-0.5 text-white hover:bg-red-700 cursor-pointer shadow-xs transition-colors"
                      title="Remove logo"
                    >
                      <Trash className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
                <Input
                  id="logo"
                  value={config.branding.logoUrl}
                  placeholder="https://res.cloudinary.com/... or click Upload Logo"
                  onChange={(e) => set({ branding: { ...config.branding, logoUrl: e.target.value } })}
                  className="font-mono text-xs flex-1"
                />
              </div>
            </div>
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
                    ? "border-primary/40 bg-primary/10 shadow-xs"
                    : "border-border bg-card hover:border-muted-foreground/40"
                )}
              >
                <div className="flex flex-col pr-2">
                  <span className={cn("text-sm font-medium", isChecked ? "text-foreground" : "text-muted-foreground")}>
                    {FEATURE_LABELS[key] || key}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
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
        title="Product fields"
        description="Which optional fields the product form shows. Core fields (title, images, price, category, stock) are always on. Typed-catalog fields (product type, subcategory, colors, materials, size guide) stay off until you enable them."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {PRODUCT_FIELDS.map(({ key, label, hint }) => {
            const isChecked = isProductFieldEnabled(config.productFields, key);
            return (
              <label
                key={key}
                className={cn(
                  "flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 transition-all duration-150 select-none",
                  isChecked
                    ? "border-primary/40 bg-primary/10 shadow-xs"
                    : "border-border bg-card hover:border-muted-foreground/40"
                )}
              >
                <div className="flex flex-col pr-2">
                  <span className={cn("text-sm font-medium", isChecked ? "text-foreground" : "text-muted-foreground")}>
                    {label}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{hint}</span>
                </div>
                <Switch
                  checked={isChecked}
                  onCheckedChange={(checked) => {
                    // Stored as an explicit allowlist. The first toggle expands
                    // the empty "everything" default into a concrete list.
                    const current = config.productFields?.length
                      ? config.productFields
                      : DEFAULT_PRODUCT_FIELD_KEYS;
                    const next = checked
                      ? [...new Set([...current, key])]
                      : current.filter((f) => f !== key);
                    set({ productFields: next });
                  }}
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
          <p className="text-muted-foreground">
            Stripe webhooks for this store should point at{" "}
            <code className="rounded bg-muted px-1">/api/t/{config.slug}/webhooks</code>.
          </p>
        </div>
      </Section>
    </div>
  );
};

export default StoreSettingsClient;
