import { maybeDecrypt } from "./crypto";
import { allowsProductionDbInDev, environmentName, isDevelopment } from "./env";
import { platformModels, type TenantDoc } from "./models";

const CACHE_TTL_MS = Number(process.env.TENANT_CACHE_TTL_MS || 60_000);

type CacheEntry = { at: number; tenant: TenantDoc | null };

const cache = new Map<string, CacheEntry>();

/**
 * Look up a tenant by slug. Cached in-process: tenant documents change rarely,
 * so a warm instance resolves this without touching Mongo.
 */
export async function getTenantBySlug(slug: string): Promise<TenantDoc | null> {
  const key = (slug || "").toLowerCase().trim();
  if (!key) return null;

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.tenant;

  const { Tenant } = await platformModels();
  const tenant = (await Tenant.findOne({ slug: key }).lean()) as TenantDoc | null;

  cache.set(key, { at: Date.now(), tenant });
  return tenant;
}

/** Same as `getTenantBySlug` but throws when missing or suspended. */
export async function requireTenant(slug: string): Promise<TenantDoc> {
  const tenant = await getTenantBySlug(slug);
  if (!tenant) throw new Error(`Unknown tenant: ${slug}`);
  if (tenant.status !== "active") throw new Error(`Tenant is suspended: ${slug}`);
  return tenant;
}

export function invalidateTenant(slug?: string) {
  if (slug) cache.delete(slug.toLowerCase().trim());
  else cache.clear();
}

export type TenantSummary = { slug: string; name: string; status: "active" | "suspended" };

/** Lightweight store directory - the superadmin store picker and the store switcher share this. */
export async function listTenants(): Promise<TenantSummary[]> {
  const { Tenant } = await platformModels();
  const tenants = await Tenant.find({}, { slug: 1, name: 1, status: 1 })
    .sort({ name: 1 })
    .lean<TenantSummary[]>();
  return tenants.map((t) => ({ slug: t.slug, name: t.name, status: t.status }));
}

/**
 * The database this tenant reads and writes.
 *
 * In development a tenant never falls through to its production database. If no
 * dev database is configured the name is derived by suffix, so the worst case is
 * an empty database rather than writes landing on a live store. Reaching
 * production from a dev run requires ALLOW_PROD_DB_IN_DEV=true.
 */
export function tenantDbName(tenant: TenantDoc): string {
  if (!isDevelopment()) return tenant.dbName;

  const explicit = tenant.dev?.dbName || tenant.dbNameDev;
  if (explicit) return explicit;

  if (allowsProductionDbInDev()) return tenant.dbName;
  return tenant.dbName + "-dev";
}

/** Storefront origin for the active environment. */
export function tenantStoreUrl(tenant: TenantDoc): string {
  if (isDevelopment() && tenant.dev?.storeUrl) return tenant.dev.storeUrl;
  return tenant.storeUrl || "";
}

/** Origins allowed to call this tenant API in the active environment. */
export function tenantAllowedOrigins(tenant: TenantDoc): string[] {
  if (isDevelopment()) {
    const devOrigins = tenant.dev?.allowedOrigins || [];
    if (devOrigins.length) return devOrigins;
  }
  return tenant.allowedOrigins || [];
}

/** Cloudinary account for the active environment. */
export function tenantCloudinary(tenant: TenantDoc) {
  if (isDevelopment() && tenant.dev?.cloudinary?.cloudName) {
    return tenant.dev.cloudinary;
  }
  return tenant.cloudinary || { cloudName: "", uploadPreset: "" };
}
export type TenantSecrets = {
  stripeSecretKey: string;
  stripePublishableKey: string;
  stripeWebhookSecret: string;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPass: string;
};

/**
 * Decrypt a tenant's secrets for the active environment.
 *
 * In development these come exclusively from the dev profile - they never fall
 * back to production values, so an unconfigured dev store fails loudly instead
 * of quietly charging a live card or mailing from the real SMTP account.
 */
export function getTenantSecrets(tenant: TenantDoc): TenantSecrets {
  // In development the dev profile is the only source, even when it is empty:
  // falling back would hand a live Stripe key to a dev run. An unconfigured dev
  // store therefore fails loudly (StripeNotConfiguredError) instead of quietly
  // charging a real card or mailing from the production SMTP account.
  const source = (isDevelopment() ? tenant.dev?.secrets : tenant.secrets) || {};
  const s = source as Record<string, unknown>;
  return {
    stripeSecretKey: maybeDecrypt(s.stripeSecretKey),
    stripePublishableKey: maybeDecrypt(s.stripePublishableKey),
    stripeWebhookSecret: maybeDecrypt(s.stripeWebhookSecret),
    smtpHost: maybeDecrypt(s.smtpHost),
    smtpPort: maybeDecrypt(s.smtpPort),
    smtpUser: maybeDecrypt(s.smtpUser),
    smtpPass: maybeDecrypt(s.smtpPass),
  };
}

export const DEFAULT_BRANDING = {
  displayName: "",
  logoUrl: "",
  faviconUrl: "",
  primaryColor: "#0f172a",
  headerTextColor: "#ffffff",
  slogan: "",
};

export const DEFAULT_FEATURES: Record<string, boolean> = {
  wholesale: true,
  pantryClub: true,
  subscriptions: true,
  leads: true,
  coupons: true,
  mixAndMatch: true,
  bundles: true,
};

/** Tenants inserted via the seed script may omit nested objects; never return undefined. */
export function tenantBranding(tenant: TenantDoc) {
  return {
    displayName: tenant.branding?.displayName || tenant.name || "",
    logoUrl: tenant.branding?.logoUrl || "",
    faviconUrl: tenant.branding?.faviconUrl || "",
    primaryColor: tenant.branding?.primaryColor || DEFAULT_BRANDING.primaryColor,
    headerTextColor: tenant.branding?.headerTextColor || DEFAULT_BRANDING.headerTextColor,
    slogan: tenant.branding?.slogan || "",
  };
}

/** Branding is safe to expose to an authenticated admin UI or a storefront. */
export function publicTenantInfo(tenant: TenantDoc) {
  return {
    slug: tenant.slug,
    name: tenant.name,
    branding: tenantBranding(tenant),
    storeUrl: tenantStoreUrl(tenant),
    cloudinary: { cloudName: tenantCloudinary(tenant).cloudName || "" },
    environment: environmentName(),
    features: { ...DEFAULT_FEATURES, ...tenant.features },
    productFields: tenant.productFields || [],
  };
}

/** Origins allowed for this tenant, including its storefront URL. */
export function getTenantAllowedOriginsForEnv(tenant: TenantDoc): string[] {
  const strip = (url: string) => (url.endsWith("/") ? url.slice(0, -1) : url);
  const origins = new Set(tenantAllowedOrigins(tenant).map(strip));
  const storeUrl = tenantStoreUrl(tenant);
  if (storeUrl) origins.add(strip(storeUrl));
  return [...origins];
}
