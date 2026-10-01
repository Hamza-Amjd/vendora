import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getStripe, StripeNotConfiguredError } from "@/lib/stripe";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { isDevelopment } from "@/lib/platform/env";
import { tenantStoreUrl } from "@/lib/platform/tenants";
import { formatMoney, fromMinorUnits, stripeCurrency, toMinorUnits } from "@/lib/currency";
import { getStoreConfig, type StoreConfig } from "@/lib/store-config";
import {
  checkoutReturnUrl,
  createSessionWithTaxFallback,
  httpsImageOrUndefined,
  looksLikeEmail,
  metaValue,
} from "@/lib/checkout/helpers";
import { buildQuote } from "@/lib/pricing/quote";
import { buildServerSessionConfig, MinimumChargeError } from "@/lib/pricing/stripe-session";
import { lockSingleUse } from "@/lib/campaigns/codes";
import { lookupStripePromoCode } from "@/lib/campaigns/stripe-promo";

// ✅ Ensure Node runtime (Stripe SDK can't run on Edge)
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return await withCors(req, new NextResponse(null, { status: 204 }));
}

// Types for both regular cart items and custom products
type CartItem = {
  _id?: string;
  id?: string;
  title: string;
  description?: string;
  media?: string[];
  images?: string[];
  price: number;
  discount?: number;    // percentage (e.g. 20 => 20%)
  quantity?: number;
  size?: string | { name?: string; priceChange?: number };
  color?: string;
  stripePriceId?: string;
};

type CustomProduct = {
  type: 'custom';
  productName: string;
  description: string;
  customizations?: string;
  price: number;
  email: string;
  customerName: string;
};

type SubscriptionItem = {
  stripePriceId: string;
  quantity?: number;
  productId?: string;
  title?: string;
};

/**
 * Note: `currency` and `pricing` are deliberately absent. Both used to be read
 * from the request body, which let any caller pick the settlement currency and
 * set its own shipping cost. They now come from the store's configuration and
 * are ignored if sent.
 */
type CheckoutBody = {
  cartItems?: CartItem[];
  customProduct?: CustomProduct;
  mode?: "payment" | "subscription";
  subscriptionItems?: SubscriptionItem[];
  pricing?: {
    subtotal?: number;
    shipping?: number;
    tax?: number;
    total?: number;
  };
  /**
   * Only used when Setting.checkout.pricingMode === "server" — see the
   * branch below. Ignored in legacy mode, same as `pricing` above.
   */
  email?: string;
  codes?: string[];
};

function normalizeSize(size: CartItem["size"]): { name?: string; priceChange?: number } | undefined {
  if (!size) return undefined;
  if (typeof size === "string") return { name: size, priceChange: 0 };
  return size;
}

function jsonError(req: NextRequest, message: string, status: number) {
  return withCors(req, NextResponse.json({ message }, { status }));
}

/** Unit price in the currency's minor units, matching the variant or cart item price. */
function toUnitAmount(item: CartItem, currency: string) {
  const size = normalizeSize(item.size);
  const sizePrice = Number(size?.priceChange ?? 0);
  const base = sizePrice > 0 ? sizePrice : Number(item.price ?? 0);
  const percent = Number(item.discount ?? 0);

  const discounted =
    base > 0
      ? base * (percent > 0 && percent < 100 ? (100 - percent) / 100 : 1)
      : 0;

  return Math.max(1, toMinorUnits(discounted, currency));
}

class CheckoutValidationError extends Error {}

function customProductToUnitAmount(customProduct: CustomProduct, config: StoreConfig) {
  const price = Number(customProduct.price ?? 0);
  const { currency, locale } = config.region;
  const minimum = config.checkout.customProductMinPrice;

  if (price < minimum) {
    throw new CheckoutValidationError(
      `Custom product price must be at least ${formatMoney(minimum, { currency, locale })}`
    );
  }

  return Math.max(toMinorUnits(minimum, currency), toMinorUnits(price, currency));
}

/**
 * Shipping options for this store.
 *
 * A rate's `countries` list narrows it to stores shipping there; Stripe's
 * inline `shipping_rate_data` cannot vary by the buyer's address, so every
 * returned option is shown to every buyer. Restricting by destination would
 * need pre-created Shipping Rate objects in Stripe.
 */
function buildShippingOptions(config: StoreConfig, subtotalMinor: number) {
  const { shipping, checkout, region } = config;
  if (!shipping.enabled || shipping.rates.length === 0) return undefined;

  const currency = stripeCurrency(region.currency);
  const subtotal = fromMinorUnits(subtotalMinor, region.currency);
  const qualifiesForFree =
    shipping.freeShippingThreshold > 0 && subtotal >= shipping.freeShippingThreshold;

  const applicable = shipping.rates.filter(
    (rate) =>
      rate.countries.length === 0 ||
      rate.countries.some((c) => checkout.allowedCountries.includes(c))
  );
  if (applicable.length === 0) return undefined;

  return applicable.map((rate) => ({
    shipping_rate_data: {
      display_name: rate.label,
      type: "fixed_amount" as const,
      fixed_amount: {
        amount: qualifiesForFree ? 0 : toMinorUnits(rate.amount, region.currency),
        currency,
      },
      delivery_estimate: {
        minimum: { unit: "business_day" as const, value: rate.minDeliveryDays },
        maximum: { unit: "business_day" as const, value: rate.maxDeliveryDays },
      },
    },
  }));
}

export async function POST(req: NextRequest) {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const stripe = getStripe(ctx.tenant);
    const config = await getStoreConfig(ctx);
    const { region, checkout } = config;
    const currency = stripeCurrency(region.currency);

    const body = await req.json().catch(() => ({}));
    const {
      cartItems = [],
      customProduct,
      mode = "payment",
      subscriptionItems = [],
      pricing,
      email,
      codes,
    }: CheckoutBody = body;

    const origin = req.headers.get("origin");
    const isDevLocalOrigin =
      isDevelopment() &&
      origin &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

    const storeBase = isDevLocalOrigin
      ? origin
      : tenantStoreUrl(ctx.tenant) || origin || "";

    if (!storeBase) {
      console.error("[checkout_POST] no storefront URL configured for", ctx.tenant.slug);
      return jsonError(req, "Server misconfiguration", 500);
    }

    const useAutomaticTax = checkout.taxMode === "automatic";

    // ——— Pantry Club / subscription checkout ———
    if (mode === "subscription") {
      const items =
        subscriptionItems.length > 0
          ? subscriptionItems
          : cartItems
              .filter((i) => i.stripePriceId)
              .map((i) => ({
                stripePriceId: i.stripePriceId!,
                quantity: i.quantity,
                productId: String(i._id || i.id || ""),
                title: i.title,
              }));

      if (items.length === 0) {
        // Fallback: this store's configured Pantry Club price.
        const defaultPrice = config.pantryClubPriceId;
        if (!defaultPrice) {
          return jsonError(
            req,
            "No subscription price configured. Set stripePriceId on a product, or the Pantry Club price in Settings.",
            400
          );
        }
        items.push({ stripePriceId: defaultPrice, quantity: 1, title: "Pantry Club" });
      }

      const subscriptionConfig: any = {
        mode: "subscription",
        ...(useAutomaticTax ? { automatic_tax: { enabled: true } } : {}),
        phone_number_collection: { enabled: checkout.collectPhoneNumber },
        billing_address_collection: checkout.billingAddressCollection,
        shipping_address_collection: {
          allowed_countries: checkout.allowedCountries,
        },
        line_items: items.map((item) => ({
          price: item.stripePriceId,
          quantity: Math.max(1, Number(item.quantity ?? 1)),
        })),
        allow_promotion_codes: checkout.allowPromotionCodes,
        success_url: checkoutReturnUrl(storeBase, checkout.subscriptionSuccessPath),
        cancel_url: checkoutReturnUrl(storeBase, checkout.subscriptionCancelPath, { sessionId: false }),
        metadata: {
          tenant: ctx.tenant.slug,
          tenantSlug: ctx.tenant.slug,
          orderType: "subscription",
          source: "pantry_club",
        },
      };

      const session = await createSessionWithTaxFallback(stripe, subscriptionConfig);
      return withCors(req, NextResponse.json(session));
    }

    // Validate we have either cart items or a custom product
    if (cartItems.length === 0 && !customProduct) {
      return jsonError(req, "Not enough data to checkout", 400);
    }

    // Build absolute URLs - different success pages for custom vs regular orders
    const success_url = customProduct
      ? checkoutReturnUrl(storeBase, checkout.customProductSuccessPath, { success: true })
      : checkoutReturnUrl(storeBase, checkout.successPath);

    const cancel_url = customProduct
      ? checkoutReturnUrl(storeBase, checkout.customProductCancelPath, { sessionId: false })
      : checkoutReturnUrl(storeBase, checkout.cancelPath, { sessionId: false });

    // ——— Server-authoritative pricing (campaigns) ———
    // Custom products keep their own flow (customProductToUnitAmount
    // already enforces a floor server-side); everything else re-prices
    // from the Product DB and evaluates live campaigns instead of trusting
    // cartItems[].price / body.pricing. See lib/pricing/quote.ts.
    if (checkout.pricingMode === "server" && !customProduct) {
      const quote = await buildQuote(
        ctx,
        config,
        { items: cartItems, email, codes: Array.isArray(codes) ? codes.slice(0, 5) : undefined },
        { fresh: true }
      );

      if (quote.invalid.length > 0) {
        return jsonError(
          req,
          `Some items in your cart are no longer available (${quote.invalid.map((i) => i.reason).join(", ")}).`,
          400
        );
      }
      if (quote.lines.length === 0) {
        return jsonError(req, "Not enough data to checkout", 400);
      }
      if (checkout.orderMinimum > 0) {
        const subtotal = fromMinorUnits(quote.totals.subtotal, region.currency);
        if (subtotal < checkout.orderMinimum) {
          return jsonError(req, `Minimum order is ${formatMoney(checkout.orderMinimum, region)}.`, 400);
        }
      }

      // Fallback for a code we couldn't resolve ourselves but Stripe
      // knows as an existing promotion code (e.g. WELCOME10) — only when
      // our own campaigns found nothing of their own to apply, since
      // Stripe allows only one `discounts` entry per session.
      let stripePromotionCodeId: string | undefined;
      if (quote.totals.merchandiseDiscount === 0) {
        const unresolvedCodes = quote.rejectedCodes.filter((r) => r.reason === "not_found").map((r) => r.code);
        for (const code of unresolvedCodes) {
          const match = await lookupStripePromoCode(stripe, code, quote.totals.subtotal, currency);
          if (match) {
            stripePromotionCodeId = match.promotionCodeId;
            break;
          }
        }
      }

      // Hold any single-use code this cart is about to redeem for 30
      // minutes, so a second concurrent checkout with the same code can't
      // also "win" it. Shared/multi-use codes are never locked — see
      // lib/campaigns/codes.ts lockSingleUse.
      const codeIds = quote.applied.map((a) => a.codeId).filter((id): id is string => Boolean(id));
      let holdsSingleUseCode = false;
      if (codeIds.length) {
        const { CampaignCode } = ctx.models;
        const codeDocs = await CampaignCode.find({ _id: { $in: codeIds } }).select("maxUses").lean();
        const singleUseIds = codeDocs.filter((d: any) => d.maxUses === 1).map((d: any) => String(d._id));
        if (singleUseIds.length) {
          holdsSingleUseCode = true;
          const lockRef = randomUUID();
          for (const id of singleUseIds) {
            const locked = await lockSingleUse(CampaignCode, id, lockRef);
            if (!locked) {
              return jsonError(req, "One of those codes was just used — please try again.", 409);
            }
          }
        }
      }

      const sessionConfig = await buildServerSessionConfig({
        stripe,
        tenant: ctx.tenant,
        config,
        quote,
        successUrl: success_url,
        cancelUrl: cancel_url,
        email,
        stripePromotionCodeId,
      });
      if (holdsSingleUseCode) {
        sessionConfig.expires_at = Math.floor(Date.now() / 1000) + 30 * 60;
      }

      const session = await createSessionWithTaxFallback(stripe, sessionConfig);
      return withCors(req, NextResponse.json(session));
    }

    let line_items = [];

    if (customProduct) {
      // Handle custom product order
      const unitAmount = customProductToUnitAmount(customProduct, config);

      line_items = [{
        price_data: {
          currency,
          product_data: {
            name: `Custom: ${customProduct.productName}`,
            description: metaValue(customProduct.description, 1000),
            metadata: {
              productType: "custom",
              customProductName: metaValue(customProduct.productName),
              customDescription: metaValue(customProduct.description),
              customizations: metaValue(customProduct.customizations || ""),
              customerEmail: metaValue(customProduct.email),
              customerName: metaValue(customProduct.customerName),
            },
          },
          unit_amount: unitAmount,
        },
        quantity: 1,
      }];
    } else {
      // Handle regular cart items
      line_items = cartItems.map((item) => {
        const size = normalizeSize(item.size);
        const sizeName = size?.name;
        const displayName = sizeName ? `${item.title ?? "Item"} (${sizeName})` : (item.title ?? "Item");
        return {
          price_data: {
            currency,
            product_data: {
              name: displayName,
              images: httpsImageOrUndefined(item.media || item.images),
              metadata: {
                productId: String(item._id || item.id || ""),
                productType: "regular",
                ...(size?.name ? { size: metaValue(size.name) } : {}),
                ...(item.color ? { color: metaValue(item.color) } : {}),
              },
            },
            unit_amount: toUnitAmount(item, region.currency),
          },
          quantity: Math.max(1, Number(item.quantity ?? 1)),
        };
      });
    }

    // Priced server-side from the line items we just built, never from the body.
    const subtotalMinor = line_items.reduce(
      (sum, li) => sum + li.price_data.unit_amount * li.quantity,
      0
    );

    if (!customProduct && checkout.orderMinimum > 0) {
      const subtotal = fromMinorUnits(subtotalMinor, region.currency);
      if (subtotal < checkout.orderMinimum) {
        return jsonError(
          req,
          `Minimum order is ${formatMoney(checkout.orderMinimum, region)}.`,
          400
        );
      }
    }

    const collectShipping = !customProduct || checkout.customProductCollectShipping;

    // Common session configuration
    const sessionConfig: any = {
      mode: "payment",
      ...(useAutomaticTax ? { automatic_tax: { enabled: true } } : {}),
      customer_creation: checkout.customerCreation,
      phone_number_collection: { enabled: checkout.collectPhoneNumber },
      billing_address_collection: checkout.billingAddressCollection,
      ...(collectShipping
        ? {
            shipping_address_collection: {
              allowed_countries: checkout.allowedCountries,
            },
          }
        : {}),
      line_items,
      allow_promotion_codes: checkout.allowPromotionCodes,
      submit_type: "pay",
      success_url,
      cancel_url,
      ...(checkout.createInvoice ? { invoice_creation: { enabled: true } } : {}),
      ...(customProduct && looksLikeEmail(customProduct.email)
        ? { customer_email: customProduct.email.trim() }
        : {}),
      metadata: {
        tenant: ctx.tenant.slug,
        tenantSlug: ctx.tenant.slug,
        ...(customProduct
          ? {
              orderType: "custom",
              customProductName: metaValue(customProduct.productName),
              customerEmail: metaValue(customProduct.email),
              customerName: metaValue(customProduct.customerName),
            }
          : {
              orderType: "regular",
            }),
      },
    };

    // Shipping rates only when we collect a shipping address
    if (collectShipping) {
      if (pricing && (pricing.shipping !== undefined || pricing.tax !== undefined)) {
        const shippingFee = Math.max(0, Number(pricing.shipping || 0) + Number(pricing.tax || 0));
        const feeMinor = toMinorUnits(shippingFee, region.currency);
        const displayName =
          shippingFee === 0
            ? (region.currency.toUpperCase() === "EUR" ? "Kostenloser Versand" : "Free Shipping")
            : (region.currency.toUpperCase() === "EUR" ? "Porto / Standardversand" : "Standard Shipping");

        sessionConfig.shipping_options = [
          {
            shipping_rate_data: {
              display_name: displayName,
              type: "fixed_amount" as const,
              fixed_amount: {
                amount: feeMinor,
                currency,
              },
              delivery_estimate: {
                minimum: { unit: "business_day" as const, value: 2 },
                maximum: { unit: "business_day" as const, value: 7 },
              },
            },
          },
        ];
      } else {
        const shippingOptions = buildShippingOptions(config, subtotalMinor);
        if (shippingOptions) sessionConfig.shipping_options = shippingOptions;
      }
    }

    const session = await createSessionWithTaxFallback(stripe, sessionConfig);
    return withCors(req, NextResponse.json(session));
  } catch (err: any) {
    console.error("[checkout_POST]", {
      message: err?.message,
      type: err?.type,
      code: err?.code,
      raw: err?.raw,
    });

    if (err instanceof CheckoutValidationError || err instanceof MinimumChargeError) {
      return jsonError(req, err.message, 400);
    }

    if (err instanceof StripeNotConfiguredError) {
      return jsonError(req, err.message, 503);
    }

    return jsonError(req, err?.message || "Internal Server Error", 500);
  }
}

