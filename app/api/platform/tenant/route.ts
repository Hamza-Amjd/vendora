import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { encryptSecret } from "@/lib/platform/crypto";
import { isDevelopment } from "@/lib/platform/env";
import { ALL_TENANTS, platformModels } from "@/lib/platform/models";
import {
  DEFAULT_FEATURES,
  getTenantBySlug,
  getTenantSecrets,
  invalidateTenant,
  tenantBranding,
} from "@/lib/platform/tenants";
import { STORE_COOKIE } from "@/lib/tenant-context";
import { ALL_PRODUCT_FIELD_KEYS, type ProductFieldKey } from "@/lib/product-fields";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Never send a stored secret back to the browser - only whether one is set.
 *
 * A last-four hint is shown for identifiers (Stripe keys, hostnames) where it
 * helps confirm the right value is installed, and withheld for passwords, where
 * revealing any characters narrows a guess.
 */
const OPAQUE_SECRETS = new Set(["smtpPass"]);

function describeSecret(value: string, field: string) {
  if (!value) return { set: false, hint: "" };
  if (OPAQUE_SECRETS.has(field)) return { set: true, hint: "" };
  return { set: true, hint: value.length > 4 ? `...${value.slice(-4)}` : "..." };
}

function resolveSlug(request: NextRequest, tid: string) {
  if (tid !== ALL_TENANTS) return tid;
  return request.cookies.get(STORE_COOKIE)?.value || "";
}

export async function GET(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  const slug = resolveSlug(request, auth.session.tid);
  const tenant = slug ? await getTenantBySlug(slug) : null;
  if (!tenant) return NextResponse.json({ message: "Store not found" }, { status: 404 });

  const secrets = getTenantSecrets(tenant);

  return NextResponse.json({
    slug: tenant.slug,
    name: tenant.name,
    environment: isDevelopment() ? "development" : "production",
    branding: {
      displayName: tenant.branding?.displayName || tenant.name || "",
      logoUrl: tenant.branding?.logoUrl || "",
      faviconUrl: tenant.branding?.faviconUrl || "",
      primaryColor: tenant.branding?.primaryColor || "#0f172a",
      headerTextColor: tenant.branding?.headerTextColor || "#ffffff",
      slogan: tenant.branding?.slogan || "",
    },
    storeUrl: tenant.storeUrl || "",
    allowedOrigins: tenant.allowedOrigins || [],
    cloudinary: tenant.cloudinary || { cloudName: "", uploadPreset: "" },
    features: { ...DEFAULT_FEATURES, ...tenant.features },
    productFields: tenant.productFields || [],
    // Read-only in the UI: changing these repoints the store at another database.
    dbName: tenant.dbName,
    dev: {
      dbName: tenant.dev?.dbName || "",
      storeUrl: tenant.dev?.storeUrl || "",
    },
    secrets: {
      stripeSecretKey: describeSecret(secrets.stripeSecretKey, "stripeSecretKey"),
      stripePublishableKey: describeSecret(secrets.stripePublishableKey, "stripePublishableKey"),
      stripeWebhookSecret: describeSecret(secrets.stripeWebhookSecret, "stripeWebhookSecret"),
      smtpHost: describeSecret(secrets.smtpHost, "smtpHost"),
      smtpPort: describeSecret(secrets.smtpPort, "smtpPort"),
      smtpUser: describeSecret(secrets.smtpUser, "smtpUser"),
      smtpPass: describeSecret(secrets.smtpPass, "smtpPass"),
    },
  });
}

const SECRET_FIELDS = [
  "stripeSecretKey",
  "stripePublishableKey",
  "stripeWebhookSecret",
  "smtpHost",
  "smtpPort",
  "smtpUser",
  "smtpPass",
] as const;

export async function PATCH(request: NextRequest) {
  const auth = requireAdmin(request);
  if (auth.error) return auth.error;

  const slug = resolveSlug(request, auth.session.tid);
  const tenant = slug ? await getTenantBySlug(slug) : null;
  if (!tenant) return NextResponse.json({ message: "Store not found" }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ message: "Invalid body" }, { status: 400 });

  const update: Record<string, unknown> = { updatedAt: new Date() };

  if (typeof body.name === "string" && body.name.trim()) update.name = body.name.trim();
  const isDev = isDevelopment();
  if (typeof body.storeUrl === "string") {
    const trimmedUrl = body.storeUrl.trim();
    update.storeUrl = trimmedUrl;
    if (isDev && trimmedUrl) {
      update["dev.storeUrl"] = trimmedUrl;
    }
  }
  if (Array.isArray(body.allowedOrigins)) {
    const cleanedOrigins = body.allowedOrigins
      .filter((o: unknown): o is string => typeof o === "string" && o.trim().length > 0)
      .map((o: string) => o.trim().replace(/\/$/, ""));
    update.allowedOrigins = cleanedOrigins;
    if (isDev && cleanedOrigins.length) {
      update["dev.allowedOrigins"] = cleanedOrigins;
    }
  }
  if (body.branding && typeof body.branding === "object") {
    const rawTextColor = String(body.branding.headerTextColor || "").toLowerCase();
    const headerTextColor = rawTextColor === "#000000" || rawTextColor === "black" ? "#000000" : "#ffffff";
    update.branding = {
      displayName: String(body.branding.displayName || ""),
      logoUrl: String(body.branding.logoUrl || ""),
      faviconUrl: String(body.branding.faviconUrl || ""),
      primaryColor: String(body.branding.primaryColor || "#0f172a"),
      headerTextColor,
      slogan: String(body.branding.slogan || ""),
    };
  }
  if (body.features && typeof body.features === "object") {
    update.features = Object.fromEntries(
      Object.entries(body.features).map(([k, v]) => [k, Boolean(v)])
    );
  }
  if (Array.isArray(body.productFields)) {
    // An empty array means "show every optional field"; see lib/product-fields.
    update.productFields = body.productFields.filter(
      (f: unknown): f is string => typeof f === "string" && ALL_PRODUCT_FIELD_KEYS.includes(f as ProductFieldKey)
    );
  }
  if (body.cloudinary && typeof body.cloudinary === "object") {
    update.cloudinary = {
      cloudName: String(body.cloudinary.cloudName || ""),
      uploadPreset: String(body.cloudinary.uploadPreset || ""),
    };
  }

  // Secrets: an empty string means "leave as is", never "clear it". Clearing is
  // explicit via the __clear__ sentinel so a blank form field cannot silently
  // wipe a live Stripe key.
  if (body.secrets && typeof body.secrets === "object") {
    const currentSecrets = {
      ...((tenant.secrets as unknown as Record<string, string>) || {}),
      ...(isDev ? ((tenant.dev?.secrets as unknown as Record<string, string>) || {}) : {}),
    };
    const nextSecrets: Record<string, string> = { ...currentSecrets };
    let touched = false;
    for (const field of SECRET_FIELDS) {
      const value = body.secrets[field];
      if (typeof value !== "string" || value === "") continue;
      const cleanValue = value.trim();
      nextSecrets[field] = cleanValue === "__clear__" ? "" : encryptSecret(cleanValue);
      touched = true;
    }
    if (touched) {
      update.secrets = nextSecrets;
      if (isDev) {
        update["dev.secrets"] = nextSecrets;
      }
    }
  }

  const { Tenant } = await platformModels();
  await Tenant.collection.updateOne({ slug: tenant.slug }, { $set: update });
  invalidateTenant(tenant.slug);

  return NextResponse.json({ message: "Saved" });
}
