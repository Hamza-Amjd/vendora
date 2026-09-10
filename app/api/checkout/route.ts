import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { isDevelopment } from "@/lib/platform/env";
import { tenantStoreUrl } from "@/lib/platform/tenants";
import { formatMoney, fromMinorUnits, stripeCurrency, toMinorUnits } from "@/lib/currency";
import { getStoreConfig, type StoreConfig } from "@/lib/store-config";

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
  price: number;
  discount?: number;    // percentage (e.g. 20 => 20%)
  quantity?: number;
  size?: { name?: string; priceChange?: number };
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
};

// Only allow https images (Stripe requirement)
const httpsImageOrUndefined = (arr?: string[]) => {
  const img = arr?.[0];
  if (!img) return undefined;
  try {
    const u = new URL(img);
    return u.protocol === "https:" ? [u.toString()] : undefined;
  } catch {
    return undefined;
  }
};

/** Unit price in the currency's minor units, after size adjustment and discount. */
function toUnitAmount(item: CartItem, currency: string) {
  const base = Number(item.price ?? 0);
  const sizeAdj = Number(item.size?.priceChange ?? 0);
  const percent = Number(item.discount ?? 0);

  const discounted =
    base + sizeAdj > 0
      ? (base + sizeAdj) * (percent > 0 && percent < 100 ? (100 - percent) / 100 : 1)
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
      return withCors(req, new NextResponse("Server misconfiguration", { status: 500 }));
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
          return withCors(
            req,
            new NextResponse(
              "No subscription price configured. Set stripePriceId on a product, or the Pantry Club price in Settings.",
              { status: 400 }
            )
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
        success_url: new URL(checkout.subscriptionSuccessPath, storeBase).toString(),
        cancel_url: new URL(checkout.subscriptionCancelPath, storeBase).toString(),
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
      return withCors(req, new NextResponse("Not enough data to checkout", { status: 400 }));
    }

    // Build absolute URLs - different success pages for custom vs regular orders
    const success_url = customProduct
      ? new URL(checkout.customProductSuccessPath, storeBase).toString()
      : new URL(checkout.successPath, storeBase).toString();

    const cancel_url = customProduct
      ? new URL(checkout.customProductCancelPath, storeBase).toString()
      : new URL(checkout.cancelPath, storeBase).toString();

    let line_items = [];

    if (customProduct) {
      // Handle custom product order
      const unitAmount = customProductToUnitAmount(customProduct, config);

      line_items = [{
        price_data: {
          currency,
          product_data: {
            name: `Custom: ${customProduct.productName}`,
            description: customProduct.description,
            metadata: {
              productType: "custom",
              customProductName: customProduct.productName,
              customDescription: customProduct.description,
              customizations: customProduct.customizations || "",
              customerEmail: customProduct.email,
              customerName: customProduct.customerName,
            },
          },
          unit_amount: unitAmount,
        },
        quantity: 1,
      }];
    } else {
      // Handle regular cart items
      line_items = cartItems.map((item) => ({
        price_data: {
          currency,
          product_data: {
            name: item.title ?? "Item",
            images: httpsImageOrUndefined(item.media),
            metadata: {
              productId: String(item._id || item.id || ""),
              productType: "regular",
              ...(item.size?.name ? { size: String(item.size.name) } : {}),
              ...(item.color ? { color: String(item.color) } : {}),
            },
          },
          unit_amount: toUnitAmount(item, region.currency),
        },
        quantity: Math.max(1, Number(item.quantity ?? 1)),
      }));
    }

    // Priced server-side from the line items we just built, never from the body.
    const subtotalMinor = line_items.reduce(
      (sum, li) => sum + li.price_data.unit_amount * li.quantity,
      0
    );

    if (!customProduct && checkout.orderMinimum > 0) {
      const subtotal = fromMinorUnits(subtotalMinor, region.currency);
      if (subtotal < checkout.orderMinimum) {
        return withCors(
          req,
          new NextResponse(
            `Minimum order is ${formatMoney(checkout.orderMinimum, region)}.`,
            { status: 400 }
          )
        );
      }
    }

    // Common session configuration
    const sessionConfig: any = {
      mode: "payment",
      ...(useAutomaticTax ? { automatic_tax: { enabled: true } } : {}),
      customer_creation: checkout.customerCreation,
      phone_number_collection: { enabled: checkout.collectPhoneNumber },
      billing_address_collection: checkout.billingAddressCollection,
      shipping_address_collection: {
        allowed_countries: checkout.allowedCountries,
      },
      line_items,
      allow_promotion_codes: checkout.allowPromotionCodes,
      submit_type: "pay",
      success_url,
      cancel_url,
      ...(checkout.createInvoice ? { invoice_creation: { enabled: true } } : {}),
      metadata: {
        tenant: ctx.tenant.slug,
        tenantSlug: ctx.tenant.slug,
        ...(customProduct
          ? {
              orderType: "custom",
              customProductName: customProduct.productName,
              customerEmail: customProduct.email,
              customerName: customProduct.customerName,
            }
          : {
              orderType: "regular",
            }),
      },
    };

    // Add shipping options only for regular orders
    if (!customProduct) {
      const shippingOptions = buildShippingOptions(config, subtotalMinor);
      if (shippingOptions) sessionConfig.shipping_options = shippingOptions;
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

    if (err instanceof CheckoutValidationError) {
      return withCors(req, new NextResponse(err.message, { status: 400 }));
    }

    return withCors(
      req,
      NextResponse.json(
        { error: err?.message || "Internal Server Error", detail: err },
        { status: 500 }
      )
    );
  }
}

/**
 * Stripe rejects `automatic_tax` for accounts without a registered head office.
 * Rather than make every store configure Stripe Tax before it can sell, retry
 * once without it. A store that never wants it should set taxMode to "none".
 */
async function createSessionWithTaxFallback(stripe: any, sessionConfig: any) {
  try {
    return await stripe.checkout.sessions.create(sessionConfig);
  } catch (createErr: any) {
    if (
      sessionConfig.automatic_tax?.enabled &&
      (createErr?.message?.includes("automatic tax") ||
       createErr?.message?.includes("head office") ||
       createErr?.message?.includes("tax"))
    ) {
      console.warn("[checkout_POST] Automatic tax failed; retrying without automatic tax:", createErr.message);
      delete sessionConfig.automatic_tax;
      return await stripe.checkout.sessions.create(sessionConfig);
    }
    throw createErr;
  }
}
