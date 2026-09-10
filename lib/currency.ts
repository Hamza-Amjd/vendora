/**
 * Currency primitives shared by the admin UI, the email templates and Stripe.
 *
 * Deliberately free of Mongo and React imports so a route handler, a server
 * component, a client component and a plain .mjs script can all use it.
 */

export type CurrencyMeta = {
  /** Minor units per major unit exponent. 2 => cents, 0 => none. */
  decimals: number;
  /** Locale used when a store hasn't picked one explicitly. */
  defaultLocale: string;
  label: string;
  /**
   * Whether Stripe can settle in this currency. False here means the store
   * has to run `checkoutMethod: "manual"` - see the Settings > Regional tab.
   */
  stripeSupported: boolean;
};

/**
 * Zero-decimal currencies are the reason `toMinorUnits` exists: Stripe expects
 * 1000 JPY as `1000`, not `100000`. The list below is the subset of Stripe's
 * zero-decimal set that a store here might plausibly use, plus every currency
 * we actively sell in.
 */
export const CURRENCY_META: Record<string, CurrencyMeta> = {
  CAD: { decimals: 2, defaultLocale: "en-CA", label: "Canadian Dollar", stripeSupported: true },
  USD: { decimals: 2, defaultLocale: "en-US", label: "US Dollar", stripeSupported: true },
  EUR: { decimals: 2, defaultLocale: "de-DE", label: "Euro", stripeSupported: true },
  GBP: { decimals: 2, defaultLocale: "en-GB", label: "British Pound", stripeSupported: true },
  AUD: { decimals: 2, defaultLocale: "en-AU", label: "Australian Dollar", stripeSupported: true },
  AED: { decimals: 2, defaultLocale: "ar-AE", label: "UAE Dirham", stripeSupported: true },
  INR: { decimals: 2, defaultLocale: "en-IN", label: "Indian Rupee", stripeSupported: true },
  // Stripe does not onboard Pakistan-based accounts. PKR stores take payment
  // through the manual (bank transfer / EasyPaisa / JazzCash) flow.
  PKR: { decimals: 2, defaultLocale: "en-PK", label: "Pakistani Rupee", stripeSupported: false },
  JPY: { decimals: 0, defaultLocale: "ja-JP", label: "Japanese Yen", stripeSupported: true },
  KRW: { decimals: 0, defaultLocale: "ko-KR", label: "South Korean Won", stripeSupported: true },
};

export const DEFAULT_CURRENCY = "CAD";

export type Region = {
  currency: string;
  locale: string;
  country: string;
};

export const DEFAULT_REGION: Region = {
  currency: DEFAULT_CURRENCY,
  locale: "en-CA",
  country: "CA",
};

export function currencyMeta(currency: string): CurrencyMeta {
  return CURRENCY_META[normalizeCurrency(currency)] ?? CURRENCY_META[DEFAULT_CURRENCY];
}

/** Uppercase ISO code, falling back to the default for anything unrecognised. */
export function normalizeCurrency(currency?: string | null): string {
  const code = String(currency || "").trim().toUpperCase();
  return code in CURRENCY_META ? code : DEFAULT_CURRENCY;
}

export function isSupportedCurrency(currency?: string | null): boolean {
  return String(currency || "").trim().toUpperCase() in CURRENCY_META;
}

export function isStripeSupportedCurrency(currency?: string | null): boolean {
  return currencyMeta(String(currency || "")).stripeSupported;
}

/** Major units (29.99) -> Stripe's minor units (2999). */
export function toMinorUnits(amount: number, currency: string): number {
  const { decimals } = currencyMeta(currency);
  const value = Number(amount);
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10 ** decimals);
}

/** Stripe's minor units (2999) -> major units (29.99). */
export function fromMinorUnits(minor: number, currency: string): number {
  const { decimals } = currencyMeta(currency);
  const value = Number(minor);
  if (!Number.isFinite(value)) return 0;
  return value / 10 ** decimals;
}

/** Stripe wants the currency lowercased on the wire. */
export function stripeCurrency(currency: string): string {
  return normalizeCurrency(currency).toLowerCase();
}

// Intl.NumberFormat construction is not free and these run inside table cell
// renderers, so keep one instance per currency+locale pair.
const moneyFormatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(
  amount: number | null | undefined,
  region: Partial<Region> = {},
  /** Override the currency's natural precision, e.g. whole-unit KPI tiles. */
  options: { fractionDigits?: number } = {}
): string {
  const currency = normalizeCurrency(region.currency);
  const meta = currencyMeta(currency);
  const locale = region.locale || meta.defaultLocale;
  const digits = options.fractionDigits ?? meta.decimals;
  const key = `${currency}|${locale}|${digits}`;

  let formatter = moneyFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    moneyFormatters.set(key, formatter);
  }

  const value = Number(amount);
  return formatter.format(Number.isFinite(value) ? value : 0);
}

/**
 * Currency symbol on its own, for chart axes and other places where the number
 * is abbreviated ("$12k") and a full formatted string won't do.
 */
export function currencySymbol(region: Partial<Region> = {}): string {
  const currency = normalizeCurrency(region.currency);
  const locale = region.locale || currencyMeta(currency).defaultLocale;
  const parts = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).formatToParts(0);
  return parts.find((p) => p.type === "currency")?.value ?? currency;
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

export function formatStoreDate(
  value: Date | string | number | null | undefined,
  locale: string = DEFAULT_REGION.locale,
  options: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" }
): string {
  if (value === null || value === undefined || value === "") return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const key = `${locale}|${JSON.stringify(options)}`;
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    dateFormatters.set(key, formatter);
  }
  return formatter.format(date);
}
