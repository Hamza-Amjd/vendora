/**
 * Pure, dependency-free identity normalizers used to match orders to the
 * same real-world customer for campaign eligibility (e.g. "first order")
 * and post-payment abuse flags (same phone/address under a different email).
 *
 * No I/O, no mongoose — safe to import from the pure campaigns engine and
 * from one-off scripts alike.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Lowercase, trim, fold `googlemail.com` into `gmail.com`, strip a
 * `+tag` local-part suffix, and — for Gmail only, where dots are provably
 * ignored by the mailbox — drop dots from the local part.
 *
 * Returns null for anything that doesn't look like an email address.
 */
export function normalizeEmailKey(email: unknown): string | null {
  if (typeof email !== "string") return null;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !EMAIL_RE.test(trimmed)) return null;

  const at = trimmed.lastIndexOf("@");
  let local = trimmed.slice(0, at);
  let domain = trimmed.slice(at + 1);

  if (domain === "googlemail.com") domain = "gmail.com";

  const plusIndex = local.indexOf("+");
  if (plusIndex >= 0) local = local.slice(0, plusIndex);

  if (domain === "gmail.com") local = local.replace(/\./g, "");

  if (!local) return null;
  return `${local}@${domain}`;
}

/**
 * Digits only, keeping the last 10 (a NANP-shaped subscriber number),
 * which absorbs leading country codes and formatting differences. Returns
 * null when there aren't enough digits to be a real phone number.
 */
export function normalizePhoneKey(phone: unknown): string | null {
  if (typeof phone !== "string" && typeof phone !== "number") return null;
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length < 7) return null;
  return digits.slice(-10);
}

function cleanAddressField(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed.toUpperCase() === "N/A") return "";
  return trimmed;
}

/**
 * `COUNTRY|POSTAL|line1-alnum`, built only from alphanumerics so that
 * formatting differences ("Unit 4, 12 Main St." vs "12 main st unit 4")
 * don't defeat the match. Returns null unless both line1 and a postal
 * code are present — a bare city/country match is too weak to flag on.
 */
export function normalizeAddressKey(address: {
  line1?: unknown;
  postalCode?: unknown;
  country?: unknown;
}): string | null {
  const line1 = cleanAddressField(address?.line1);
  const postalCode = cleanAddressField(address?.postalCode);
  const country = cleanAddressField(address?.country);
  if (!line1 || !postalCode) return null;

  const alnum = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const postalKey = alnum(postalCode);
  const line1Key = alnum(line1);
  const countryKey = alnum(country) || "xx";
  if (!postalKey || !line1Key) return null;

  return `${countryKey}|${postalKey}|${line1Key}`;
}

/** Mongo filter for "this email has a prior order that should count". */
export function priorOrderFilter(customerEmailKey: string) {
  return {
    customerEmailKey,
    status: { $ne: "Cancelled" },
    paymentStatus: { $nin: ["Failed", "Refunded"] },
  };
}
