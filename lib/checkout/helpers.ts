/**
 * Shared between legacy and server-mode checkout (app/api/checkout/route.ts
 * and lib/pricing/stripe-session.ts). Moved out verbatim so both paths use
 * the exact same URL-building and tax-fallback behaviour — copying this
 * logic into a second file would be exactly the kind of drift the
 * campaigns pricing engine exists to close.
 */

/** Only allow https images (Stripe requirement) */
export const httpsImageOrUndefined = (arr?: string[]) => {
  const img = arr?.[0];
  if (!img) return undefined;
  try {
    const u = new URL(img);
    return u.protocol === "https:" ? [u.toString()] : undefined;
  } catch {
    return undefined;
  }
};

/** Stripe metadata values must be strings and at most 500 characters. */
export function metaValue(value: unknown, max = 500): string {
  const text = String(value ?? "");
  return text.length <= max ? text : text.slice(0, max);
}

export function looksLikeEmail(value: unknown): value is string {
  return typeof value === "string" && /\S+@\S+\.\S+/.test(value.trim());
}

/**
 * Build an absolute return URL. Stripe substitutes `{CHECKOUT_SESSION_ID}`
 * literally, so the braces must not be URL-encoded.
 */
export function checkoutReturnUrl(
  storeBase: string,
  path: string,
  extras?: { success?: boolean; sessionId?: boolean }
) {
  const base = storeBase.endsWith("/") ? storeBase : `${storeBase}/`;
  const url = new URL(path, base);
  if (extras?.success && !url.searchParams.has("success")) {
    url.searchParams.set("success", "true");
  }
  const href = url.toString();
  if (extras?.sessionId === false) return href;
  if (href.includes("{CHECKOUT_SESSION_ID}") || url.searchParams.has("session_id")) {
    return href;
  }
  return `${href}${url.search ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`;
}

/**
 * Stripe rejects `automatic_tax` for accounts without a registered head office.
 * Rather than make every store configure Stripe Tax before it can sell, retry
 * once without it. A store that never wants it should set taxMode to "none".
 */
export async function createSessionWithTaxFallback(stripe: any, sessionConfig: any) {
  try {
    return await stripe.checkout.sessions.create(sessionConfig);
  } catch (createErr: any) {
    if (
      sessionConfig.automatic_tax?.enabled &&
      (createErr?.message?.includes("automatic tax") ||
        createErr?.message?.includes("head office") ||
        createErr?.message?.includes("tax"))
    ) {
      console.warn("[checkout] Automatic tax failed; retrying without automatic tax:", createErr.message);
      delete sessionConfig.automatic_tax;
      return await stripe.checkout.sessions.create(sessionConfig);
    }
    throw createErr;
  }
}
