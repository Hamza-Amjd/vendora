import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { requireTenantContext, withCors } from "@/lib/tenant-context";

import { tenantStoreUrl } from "@/lib/platform/tenants";
// ✅ Ensure Node runtime (Stripe SDK can't run on Edge)
export const runtime = "nodejs";

export async function OPTIONS(req: NextRequest) {
  return await withCors(req, new NextResponse(null, { status: 204 }));
}

// Types for both regular cart items and custom products
type CartItem = {
  _id: string;
  id?: string;
  title: string;
  description?: string;
  media?: string[];
  price: number;        // base price in CAD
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
  price: number;        // price in CAD (minimum $25)
  email: string;
  customerName: string;
};

type SubscriptionItem = {
  stripePriceId: string;
  quantity?: number;
  productId?: string;
  title?: string;
};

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

function toUnitAmountCAD(item: CartItem) {
  const base = Number(item.price ?? 0);
  const sizeAdj = Number(item.size?.priceChange ?? 0);
  const percent = Number(item.discount ?? 0);

  const discounted =
    base + sizeAdj > 0
      ? (base + sizeAdj) * (percent > 0 && percent < 100 ? (100 - percent) / 100 : 1)
      : 0;

  const cents = Math.round(discounted * 100);
  return Math.max(1, cents);
}

function customProductToUnitAmount(customProduct: CustomProduct) {
  const price = Number(customProduct.price ?? 0);

  // Validate minimum price for custom products
  if (price < 25) {
    throw new Error("Custom product price must be at least $25");
  }

  const cents = Math.round(price * 100);
  return Math.max(2500, cents); // Ensure minimum $25
}

export async function POST(req: NextRequest) {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const stripe = getStripe(ctx.tenant);
    const body = await req.json().catch(() => ({}));
    const {
      cartItems = [],
      customProduct,
      mode = "payment",
      subscriptionItems = [],
    }: CheckoutBody = body;

    const storeBase = tenantStoreUrl(ctx.tenant);
    if (!storeBase) {
      console.error("ECOMMERCE_STORE_URL is not set");
      return new NextResponse("Server misconfiguration", { status: 500 });
    }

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
        const storeSettings = await ctx.models.Setting.findOne().lean<{ pantryClubPriceId?: string } | null>();
        const defaultPrice = storeSettings?.pantryClubPriceId;
        if (!defaultPrice) {
          return new NextResponse(
            "No subscription price configured. Set stripePriceId on a product, or the Pantry Club price in Settings.",
            { status: 400 }
          );
        }
        items.push({ stripePriceId: defaultPrice, quantity: 1, title: "Pantry Club" });
      }

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        automatic_tax: { enabled: true },
        phone_number_collection: { enabled: true },
        billing_address_collection: "auto",
        shipping_address_collection: {
          allowed_countries: ["CA", "US"],
        },
        line_items: items.map((item) => ({
          price: item.stripePriceId,
          quantity: Math.max(1, Number(item.quantity ?? 1)),
        })),
        allow_promotion_codes: true,
        success_url: new URL("/payment-success?type=subscription", storeBase).toString(),
        cancel_url: new URL("/products#pantry-club", storeBase).toString(),
        metadata: {
          orderType: "subscription",
          source: "pantry_club",
        },
      });

      return withCors(req, NextResponse.json(session));
    }

    // Validate we have either cart items or a custom product
    if (cartItems.length === 0 && !customProduct) {
      return new NextResponse("Not enough data to checkout", { status: 400 });
    }

    // Build absolute URLs - different success pages for custom vs regular orders
    const success_url = customProduct
      ? new URL("/custom-product-success", storeBase).toString()
      : new URL("/payment-success", storeBase).toString();

    const cancel_url = customProduct
      ? new URL("/custom-product", storeBase).toString()
      : new URL("/cart", storeBase).toString();

    let line_items = [];

    if (customProduct) {
      // Handle custom product order
      const unitAmount = customProductToUnitAmount(customProduct);

      line_items = [{
        price_data: {
          currency: "cad",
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
          currency: "cad",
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
          unit_amount: toUnitAmountCAD(item),
        },
        quantity: Math.max(1, Number(item.quantity ?? 1)),
      }));
    }

    // Common session configuration
    const sessionConfig: any = {
      mode: "payment",
      automatic_tax: { enabled: true },
      customer_creation: "if_required",
      phone_number_collection: { enabled: true },
      billing_address_collection: "auto",
      shipping_address_collection: {
        allowed_countries: ["CA", "US"],
      },
      line_items,
      allow_promotion_codes: true,
      submit_type: "pay",
      success_url,
      cancel_url,
      invoice_creation: { enabled: true },
      metadata: customProduct ? {
        orderType: "custom",
        customProductName: customProduct.productName,
        customerEmail: customProduct.email,
        customerName: customProduct.customerName,
      } : {
        orderType: "regular",
      },
    };

    // Add shipping options only for regular orders for now (as per existing logic)
    if (!customProduct) {
      sessionConfig.shipping_options = [
        {
          shipping_rate_data: {
            display_name: "Standard Shipping (Canada)",
            type: "fixed_amount",
            fixed_amount: { amount: 599, currency: "cad" },
            delivery_estimate: {
              minimum: { unit: "business_day", value: 2 },
              maximum: { unit: "business_day", value: 7 },
            },
          },
        },
      ];
    }

    const session = await stripe.checkout.sessions.create(sessionConfig);

    return withCors(req, NextResponse.json(session));
  } catch (err: any) {
    console.error("[checkout_POST]", {
      message: err?.message,
      type: err?.type,
      code: err?.code,
      raw: err?.raw,
    });

    // Return specific error for custom product price validation
    if (err.message?.includes("Custom product price must be at least")) {
      return withCors(req, new NextResponse(err.message, { status: 400 }));
    }

    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
}
