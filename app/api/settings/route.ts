import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { currencyMeta, isSupportedCurrency, normalizeCurrency } from "@/lib/currency";
import { invalidateStoreConfig, normalizeStoreConfig } from "@/lib/store-config";

import { isStripeConfigured } from "@/lib/stripe";

export const GET = async (req: NextRequest) => {
    try {
        const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Setting } = ctx.models;

        let settings = await Setting.findOne();

        // If no settings exist, create a default one
        if (!settings) {
            settings = await Setting.create({
                bannerMessage: "🚚 We are currently on vacation. All orders placed now will be shipped soon.",
                showBanner: false,
                siteRating: 4.9,
                siteReviewCount: 120,
                checkoutMethod: "stripe",
                manualPaymentInstructions: "",
                pantryClubPlanName: "Pantry Club",
                pantryClubPrice: 0,
            });
        }

        // Storefronts read this endpoint for currency and shipping rules, so send
        // the defaulted view alongside the raw document rather than making every
        // caller reimplement the fallbacks.
        const body = {
            ...(settings.toObject ? settings.toObject() : settings),
            resolved: normalizeStoreConfig(settings.toObject ? settings.toObject() : settings),
            isStripeConfigured: isStripeConfigured(ctx.tenant),
        };

        return withCors(req, NextResponse.json(body, { status: 200 }));
    } catch (err) {
        console.log("[settings_GET]", err);
        return withCors(req, new NextResponse("Internal Error", { status: 500 }));
    }
};

export const OPTIONS = async (req: NextRequest) =>
    withCors(req, new NextResponse(null, { status: 204 }));

/** Scalar fields a client may set, with the coercion each one needs. */
const SCALAR_FIELDS: Record<string, (v: any) => any> = {
    bannerMessage: String,
    showBanner: Boolean,
    expectedShipDateDefault: String,
    siteRating: Number,
    siteReviewCount: Number,
    checkoutMethod: (v) => (v === "manual" ? "manual" : "stripe"),
    manualPaymentInstructions: String,
    pantryClubPlanName: String,
    pantryClubPrice: Number,
    pantryClubPriceId: String,
};

const CHECKOUT_FIELDS: Record<string, (v: any) => any> = {
    allowedCountries: (v) =>
        Array.isArray(v)
            ? v.filter((c: unknown) => typeof c === "string" && c.trim()).map((c: string) => c.trim().toUpperCase())
            : undefined,
    taxMode: (v) => (v === "none" ? "none" : "automatic"),
    allowPromotionCodes: Boolean,
    collectPhoneNumber: Boolean,
    billingAddressCollection: (v) => (v === "required" ? "required" : "auto"),
    createInvoice: Boolean,
    customerCreation: (v) => (v === "always" ? "always" : "if_required"),
    successPath: String,
    cancelPath: String,
    subscriptionSuccessPath: String,
    subscriptionCancelPath: String,
    customProductSuccessPath: String,
    customProductCancelPath: String,
    customProductMinPrice: Number,
    customProductCollectShipping: Boolean,
    orderMinimum: Number,
    pricingMode: (v) => (v === "server" ? "server" : "legacy"),
};

export const POST = async (req: NextRequest) => {
    try {
        const auth = requireAdmin(req);
        if (auth.error) return auth.error;
        const { ctx, error } = await requireTenantContext(req);
        if (error) return error;
        const { Setting } = ctx.models;

        const body = await req.json().catch(() => null);
        if (!body || typeof body !== "object") {
            return withCors(req, NextResponse.json({ message: "Invalid body" }, { status: 400 }));
        }

        // An allowlist walked with an explicit undefined check: a partial save
        // must never blank a field the client simply didn't send.
        const update: Record<string, unknown> = { updatedAt: new Date() };

        for (const [field, coerce] of Object.entries(SCALAR_FIELDS)) {
            if (body[field] !== undefined) update[field] = coerce(body[field]);
        }

        if (body.region && typeof body.region === "object") {
            const requested = body.region.currency;
            if (requested !== undefined && !isSupportedCurrency(requested)) {
                return withCors(
                    req,
                    NextResponse.json(
                        { message: `Unsupported currency: ${requested}` },
                        { status: 400 }
                    )
                );
            }
            const currency = normalizeCurrency(requested);
            update.region = {
                currency,
                // Blank locale follows the currency's default rather than sticking
                // at whatever the store had before.
                locale: String(body.region.locale || "").trim() || currencyMeta(currency).defaultLocale,
                country: String(body.region.country || "").trim().toUpperCase() || "CA",
            };
        }

        if (body.checkout && typeof body.checkout === "object") {
            for (const [field, coerce] of Object.entries(CHECKOUT_FIELDS)) {
                if (body.checkout[field] === undefined) continue;
                const value = coerce(body.checkout[field]);
                if (value !== undefined) update[`checkout.${field}`] = value;
            }
        }

        if (body.shipping && typeof body.shipping === "object") {
            if (body.shipping.enabled !== undefined) {
                update["shipping.enabled"] = Boolean(body.shipping.enabled);
            }
            if (body.shipping.freeShippingThreshold !== undefined) {
                update["shipping.freeShippingThreshold"] = Math.max(0, Number(body.shipping.freeShippingThreshold) || 0);
            }
            if (Array.isArray(body.shipping.rates)) {
                update["shipping.rates"] = body.shipping.rates
                    .filter((r: any) => r && typeof r === "object")
                    .map((r: any) => ({
                        label: String(r.label || "Standard Shipping").trim(),
                        amount: Math.max(0, Number(r.amount) || 0),
                        minDeliveryDays: Math.max(0, Number(r.minDeliveryDays) || 0),
                        maxDeliveryDays: Math.max(0, Number(r.maxDeliveryDays) || 0),
                        countries: Array.isArray(r.countries)
                            ? r.countries
                                  .filter((c: unknown) => typeof c === "string" && c.trim())
                                  .map((c: string) => c.trim().toUpperCase())
                            : [],
                    }));
            }
        }

        if (body.wholesale && typeof body.wholesale === "object" && body.wholesale.minQuantity !== undefined) {
            update["wholesale.minQuantity"] = Math.max(1, Number(body.wholesale.minQuantity) || 1);
        }

        const settings = await Setting.findOneAndUpdate(
            {},
            { $set: update },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        invalidateStoreConfig(ctx.tenant.slug);

        return withCors(req, NextResponse.json(settings, { status: 200 }));
    } catch (err) {
        console.log("[settings_POST]", err);
        return withCors(req, new NextResponse("Internal Error", { status: 500 }));
    }
};

export const dynamic = "force-dynamic";
