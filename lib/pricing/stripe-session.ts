/**
 * Builds a Stripe Checkout Session config from a server-computed Quote
 * (lib/pricing/quote.ts) instead of from whatever the browser sent — see
 * app/api/checkout/route.ts's `pricingMode === "server"` branch.
 *
 * Stripe rules this respects:
 *  - `discounts` accepts at most one entry and is mutually exclusive with
 *    `allow_promotion_codes` (Stripe rejects a session that sets both), so
 *    a merchandise discount is collapsed into one per-session Stripe
 *    coupon and `allow_promotion_codes` is only set when there ISN'T one —
 *    existing storefront-typed promo codes (e.g. WELCOME10) still work
 *    whenever no campaign discount applies.
 *  - Coupon discounts never apply to shipping in Checkout, so a shipping
 *    discount is expressed as a lower `shipping_options` amount instead.
 *  - A free gift is a full-price line covered by the coupon, not a $0
 *    line — no untested Stripe zero-amount-line behaviour, and it keeps
 *    `discountAmount` reconciled with the order total the same way an
 *    existing WELCOME10 discount already is.
 */
import type Stripe from "stripe";
import { stripeCurrency } from "@/lib/currency";
import { httpsImageOrUndefined, looksLikeEmail, metaValue } from "@/lib/checkout/helpers";
import type { StoreConfig } from "@/lib/store-config";
import type { Quote } from "./quote";

const MAX_APPLIED_IN_METADATA = 8;
const COUPON_NAME_MAX = 40; // Stripe's coupon `name` limit.
/**
 * A conservative, currency-agnostic floor below which Stripe is known to
 * reject a Checkout Session's total — Stripe's real per-currency minimums
 * vary (documented on their site), but 50 minor units sits safely under
 * all of them for both 2-decimal currencies (≈$0.50) and the 0-decimal
 * ones this store supports (JPY/KRW), so this catches "discounted to
 * (near) zero" without hardcoding a table we can't verify here.
 */
const MIN_CHARGE_MINOR = 50;

export class MinimumChargeError extends Error {}

function encodeApplied(quote: Quote): string {
  return quote.applied
    .slice(0, MAX_APPLIED_IN_METADATA)
    .map((a) => `${a.campaignId}:${a.amount}:${a.shippingDiscount}:${a.codeId ?? ""}`)
    .join(",")
    .slice(0, 500);
}

export async function buildServerSessionConfig(params: {
  stripe: Stripe;
  tenant: { slug: string };
  config: StoreConfig;
  quote: Quote;
  successUrl: string;
  cancelUrl: string;
  email?: string;
  /** A Stripe promotion code (e.g. WELCOME10) to use as a fallback — see lib/campaigns/stripe-promo.ts. Ignored when a campaign discount already applies. */
  stripePromotionCodeId?: string;
}): Promise<Stripe.Checkout.SessionCreateParams> {
  const { stripe, tenant, config, quote, successUrl, cancelUrl, email, stripePromotionCodeId } = params;
  const { region, checkout, shipping } = config;
  const currency = stripeCurrency(region.currency);
  const useAutomaticTax = checkout.taxMode === "automatic";

  const cheapestShippingAfterDiscount = quote.totals.cheapestShipping ?? 0;
  const chargeTotal = quote.totals.subtotal - quote.totals.merchandiseDiscount + cheapestShippingAfterDiscount;
  if (chargeTotal < MIN_CHARGE_MINOR) {
    throw new MinimumChargeError(
      `This cart's total is too low to charge after discounts (${chargeTotal} minor units). Lower the discount or raise the order minimum.`
    );
  }

  const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] = quote.lines.map((l) => ({
    price_data: {
      currency,
      product_data: {
        name: l.size ? `${l.title} (${l.size})` : l.title,
        images: httpsImageOrUndefined(l.image ? [l.image] : undefined),
        metadata: {
          productId: l.productId,
          productType: l.isMixAndMatch ? "mixmatch" : l.isBundleVariant ? "bundle" : "regular",
          ...(l.size ? { size: metaValue(l.size) } : {}),
          ...(l.color ? { color: metaValue(l.color) } : {}),
          ...(l.discount > 0 ? { discount: String(l.discount) } : {}),
        },
      },
      unit_amount: l.unitPrice,
    },
    quantity: l.quantity,
  }));

  for (const gift of quote.gifts) {
    line_items.push({
      price_data: {
        currency,
        product_data: {
          name: `${gift.title} (Free Gift)`,
          metadata: { productId: gift.productId, productType: "gift", campaignId: gift.campaignId },
        },
        unit_amount: gift.unitPrice,
      },
      quantity: gift.quantity,
    });
  }

  const sessionConfig: Stripe.Checkout.SessionCreateParams = {
    mode: "payment",
    ...(useAutomaticTax ? { automatic_tax: { enabled: true } } : {}),
    customer_creation: checkout.customerCreation,
    phone_number_collection: { enabled: checkout.collectPhoneNumber },
    billing_address_collection: checkout.billingAddressCollection,
    shipping_address_collection: {
      allowed_countries: checkout.allowedCountries as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[],
    },
    line_items,
    submit_type: "pay",
    success_url: successUrl,
    cancel_url: cancelUrl,
    ...(checkout.createInvoice ? { invoice_creation: { enabled: true } } : {}),
    ...(looksLikeEmail(email) ? { customer_email: email!.trim() } : {}),
    metadata: {
      tenant: tenant.slug,
      tenantSlug: tenant.slug,
      orderType: "regular",
      pricing: "server",
      emailKey: quote.customer.emailKey ?? "",
      applied: encodeApplied(quote),
    },
  };

  if (quote.shipping.length) {
    sessionConfig.shipping_options = quote.shipping.map((rate, i) => {
      const configured = shipping.rates[i];
      return {
        shipping_rate_data: {
          display_name: rate.amount === 0 ? "Free Shipping" : rate.label,
          type: "fixed_amount",
          fixed_amount: { amount: rate.amount, currency },
          delivery_estimate: {
            minimum: { unit: "business_day", value: configured?.minDeliveryDays ?? 2 },
            maximum: { unit: "business_day", value: configured?.maxDeliveryDays ?? 7 },
          },
        },
      };
    });
  }

  // Stripe allows only one of `discounts` / `allow_promotion_codes`.
  if (quote.totals.merchandiseDiscount > 0) {
    const coupon = await stripe.coupons.create({
      amount_off: quote.totals.merchandiseDiscount,
      currency,
      duration: "once",
      max_redemptions: 1,
      redeem_by: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
      name: metaValue(quote.applied.map((a) => a.title).join(", ") || "Discount", COUPON_NAME_MAX),
    });
    sessionConfig.discounts = [{ coupon: coupon.id }];
  } else if (stripePromotionCodeId) {
    sessionConfig.discounts = [{ promotion_code: stripePromotionCodeId }];
  } else {
    sessionConfig.allow_promotion_codes = checkout.allowPromotionCodes;
  }

  return sessionConfig;
}
