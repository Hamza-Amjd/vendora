/**
 * Fallback for a code our own CampaignCode collection doesn't know about —
 * an existing Stripe promotion code (e.g. the newsletter's WELCOME10,
 * created by app/api/leads/route.ts or the admin's "send coupons"
 * feature). Only consulted for codes that failed to resolve against our
 * own DB (see lib/campaigns/codes.ts resolveCodes), and only used when our
 * own campaigns produced no merchandise discount of their own — Stripe
 * allows exactly one `discounts` entry per Checkout Session, so the two
 * mechanisms can't both win. That makes this a pure fallback, matching how
 * `allow_promotion_codes` already lets a customer type WELCOME10 directly
 * on Stripe's hosted page today.
 */
import type Stripe from "stripe";

export type StripePromoMatch = { promotionCodeId: string; estimatedDiscountMinor: number };

export async function lookupStripePromoCode(
  stripe: Stripe,
  code: string,
  subtotalMinor: number,
  currency: string
): Promise<StripePromoMatch | null> {
  try {
    const list = await stripe.promotionCodes.list({ code, active: true, limit: 1 });
    const promo = list.data[0];
    if (!promo) return null;
    const coupon = promo.coupon;
    if (!coupon || coupon.valid === false) return null;

    let estimatedDiscountMinor = 0;
    if (coupon.amount_off != null && coupon.currency === currency) {
      estimatedDiscountMinor = coupon.amount_off;
    } else if (coupon.percent_off != null) {
      estimatedDiscountMinor = Math.round((subtotalMinor * coupon.percent_off) / 100);
    }
    return { promotionCodeId: promo.id, estimatedDiscountMinor };
  } catch (err) {
    console.error("[stripe-promo] lookup failed:", err);
    return null;
  }
}
