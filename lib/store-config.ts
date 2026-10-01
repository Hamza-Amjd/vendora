import {
  DEFAULT_REGION,
  currencyMeta,
  normalizeCurrency,
  type Region,
} from "./currency";
import type { TenantModels } from "./tenant-db";

export type ShippingRate = {
  label: string;
  amount: number;
  minDeliveryDays: number;
  maxDeliveryDays: number;
  countries: string[];
};

export type CheckoutConfig = {
  allowedCountries: string[];
  taxMode: "automatic" | "none";
  allowPromotionCodes: boolean;
  collectPhoneNumber: boolean;
  billingAddressCollection: "auto" | "required";
  createInvoice: boolean;
  customerCreation: "if_required" | "always";
  successPath: string;
  cancelPath: string;
  subscriptionSuccessPath: string;
  subscriptionCancelPath: string;
  customProductSuccessPath: string;
  customProductCancelPath: string;
  customProductMinPrice: number;
  /** When false, custom-product Stripe sessions skip shipping (Marwas-style). */
  customProductCollectShipping: boolean;
  orderMinimum: number;
  /**
   * "legacy" (default): checkout, the webhook and manual orders behave
   * exactly as before — client-sent prices and shipping are trusted.
   * "server": campaigns apply, and checkout/manual orders re-price the
   * cart from the Product DB via lib/pricing/quote.ts. See docs/campaigns.md
   * before switching a store that has a storefront promo (e.g. a
   * client-side "first order free shipping" flag) still relying on the
   * legacy behaviour.
   */
  pricingMode: "legacy" | "server";
};

export type ShippingConfig = {
  enabled: boolean;
  freeShippingThreshold: number;
  rates: ShippingRate[];
};

export type StoreConfig = {
  region: Region;
  checkout: CheckoutConfig;
  shipping: ShippingConfig;
  wholesale: { minQuantity: number };
  checkoutMethod: "stripe" | "manual";
  pantryClubPriceId: string;
};

export const DEFAULT_SHIPPING_RATE: ShippingRate = {
  label: "Standard Shipping",
  amount: 5.99,
  minDeliveryDays: 2,
  maxDeliveryDays: 7,
  countries: [],
};

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  region: { ...DEFAULT_REGION },
  checkout: {
    allowedCountries: ["CA", "US"],
    taxMode: "automatic",
    allowPromotionCodes: true,
    collectPhoneNumber: true,
    billingAddressCollection: "auto",
    createInvoice: true,
    customerCreation: "if_required",
    successPath: "/payment-success",
    cancelPath: "/cart",
    subscriptionSuccessPath: "/payment-success?type=subscription",
    subscriptionCancelPath: "/products#pantry-club",
    customProductSuccessPath: "/custom-order?success=true",
    customProductCancelPath: "/custom-order",
    customProductMinPrice: 25,
    customProductCollectShipping: false,
    orderMinimum: 0,
    pricingMode: "legacy",
  },
  shipping: {
    enabled: true,
    freeShippingThreshold: 0,
    rates: [DEFAULT_SHIPPING_RATE],
  },
  wholesale: { minQuantity: 3 },
  checkoutMethod: "stripe",
  pantryClubPriceId: "",
};

type RawSetting = Record<string, any> | null | undefined;

const str = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim() ? value.trim() : fallback;

const checkoutPath = (value: unknown, fallback: string, legacy: string[]) => {
  const v = str(value, fallback);
  return legacy.includes(v) ? fallback : v;
};

const num = (value: unknown, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const bool = (value: unknown, fallback: boolean) =>
  typeof value === "boolean" ? value : fallback;

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const countryList = (value: unknown, fallback: string[]) => {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    .map((c) => c.trim().toUpperCase());
  return cleaned.length ? cleaned : fallback;
};

/**
 * Normalise one Setting document into a fully-populated config.
 *
 * Every field is defaulted, so callers never deal with `undefined` - important
 * because stores created before these fields existed have no `region` block at
 * all, and checkout must not fall over on them.
 */
export function normalizeStoreConfig(raw: RawSetting): StoreConfig {
  const d = DEFAULT_STORE_CONFIG;
  const s = raw || {};

  const currency = normalizeCurrency(s.region?.currency ?? d.region.currency);
  // An unset locale follows the currency rather than pinning to en-CA, so
  // setting EUR alone already formats as 1.234,56 €.
  const locale = str(s.region?.locale, currencyMeta(currency).defaultLocale);

  const rawRates = Array.isArray(s.shipping?.rates) ? s.shipping.rates : null;
  const rates: ShippingRate[] = rawRates?.length
    ? rawRates.map((r: any) => ({
        label: str(r?.label, DEFAULT_SHIPPING_RATE.label),
        amount: Math.max(0, num(r?.amount, 0)),
        minDeliveryDays: Math.max(0, num(r?.minDeliveryDays, DEFAULT_SHIPPING_RATE.minDeliveryDays)),
        maxDeliveryDays: Math.max(0, num(r?.maxDeliveryDays, DEFAULT_SHIPPING_RATE.maxDeliveryDays)),
        countries: countryList(r?.countries, []),
      }))
    : d.shipping.rates;

  return {
    region: {
      currency,
      locale,
      country: str(s.region?.country, d.region.country).toUpperCase(),
    },
    checkout: {
      allowedCountries: countryList(s.checkout?.allowedCountries, d.checkout.allowedCountries),
      taxMode: oneOf(s.checkout?.taxMode, ["automatic", "none"] as const, d.checkout.taxMode),
      allowPromotionCodes: bool(s.checkout?.allowPromotionCodes, d.checkout.allowPromotionCodes),
      collectPhoneNumber: bool(s.checkout?.collectPhoneNumber, d.checkout.collectPhoneNumber),
      billingAddressCollection: oneOf(
        s.checkout?.billingAddressCollection,
        ["auto", "required"] as const,
        d.checkout.billingAddressCollection
      ),
      createInvoice: bool(s.checkout?.createInvoice, d.checkout.createInvoice),
      customerCreation: oneOf(
        s.checkout?.customerCreation,
        ["if_required", "always"] as const,
        d.checkout.customerCreation
      ),
      successPath: str(s.checkout?.successPath, d.checkout.successPath),
      cancelPath: str(s.checkout?.cancelPath, d.checkout.cancelPath),
      subscriptionSuccessPath: str(s.checkout?.subscriptionSuccessPath, d.checkout.subscriptionSuccessPath),
      subscriptionCancelPath: str(s.checkout?.subscriptionCancelPath, d.checkout.subscriptionCancelPath),
      customProductSuccessPath: checkoutPath(
        s.checkout?.customProductSuccessPath,
        d.checkout.customProductSuccessPath,
        ["/custom-product-success"]
      ),
      customProductCancelPath: checkoutPath(
        s.checkout?.customProductCancelPath,
        d.checkout.customProductCancelPath,
        ["/custom-product"]
      ),
      customProductMinPrice: Math.max(0, num(s.checkout?.customProductMinPrice, d.checkout.customProductMinPrice)),
      customProductCollectShipping: bool(
        s.checkout?.customProductCollectShipping,
        d.checkout.customProductCollectShipping
      ),
      orderMinimum: Math.max(0, num(s.checkout?.orderMinimum, d.checkout.orderMinimum)),
      pricingMode: oneOf(s.checkout?.pricingMode, ["legacy", "server"] as const, d.checkout.pricingMode),
    },
    shipping: {
      enabled: bool(s.shipping?.enabled, d.shipping.enabled),
      freeShippingThreshold: Math.max(0, num(s.shipping?.freeShippingThreshold, d.shipping.freeShippingThreshold)),
      rates,
    },
    wholesale: {
      minQuantity: Math.max(1, num(s.wholesale?.minQuantity, d.wholesale.minQuantity)),
    },
    checkoutMethod: oneOf(s.checkoutMethod, ["stripe", "manual"] as const, d.checkoutMethod),
    pantryClubPriceId: str(s.pantryClubPriceId, d.pantryClubPriceId),
  };
}

// Same in-process TTL cache as lib/platform/tenants.ts: the settings document
// changes rarely but is read on every checkout and every dashboard render.
const CACHE_TTL_MS = Number(process.env.STORE_CONFIG_CACHE_TTL_MS || 60_000);

type CacheEntry = { at: number; config: StoreConfig };
const cache = new Map<string, CacheEntry>();

export function invalidateStoreConfig(slug?: string) {
  if (slug) cache.delete(slug.toLowerCase().trim());
  else cache.clear();
}

/** The store's commerce configuration, defaulted and cached per tenant. */
export async function getStoreConfig(ctx: {
  tenant: { slug: string };
  models: Pick<TenantModels, "Setting">;
}): Promise<StoreConfig> {
  const key = ctx.tenant.slug.toLowerCase().trim();

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.config;

  const raw = await ctx.models.Setting.findOne().lean<RawSetting>();
  const config = normalizeStoreConfig(raw);

  cache.set(key, { at: Date.now(), config });
  return config;
}
