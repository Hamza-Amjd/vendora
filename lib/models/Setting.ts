import mongoose from "mongoose";

/**
 * One shipping option offered at checkout. `countries` empty means "offer this
 * rate everywhere the store ships"; otherwise it is an ISO-3166 allowlist.
 */
const ShippingRateSchema = new mongoose.Schema(
    {
        label: { type: String, default: "Standard Shipping" },
        amount: { type: Number, default: 0 },
        minDeliveryDays: { type: Number, default: 2 },
        maxDeliveryDays: { type: Number, default: 7 },
        countries: { type: [String], default: [] },
    },
    { _id: false }
);

export const SettingSchema = new mongoose.Schema({
    bannerMessage: { type: String, default: "" },
    showBanner: { type: Boolean, default: false },
    expectedShipDateDefault: { type: String, default: "" },
    checkoutMethod: { type: String, enum: ["stripe", "manual"], default: "stripe" },
    manualPaymentInstructions: { type: String, default: "" },
    pantryClubPlanName: { type: String, default: "Pantry Club" },
    pantryClubPrice: { type: Number, default: 0 },
    pantryClubPriceId: { type: String, default: "" },
    siteRating: { type: Number, default: 4.9, min: 0, max: 5 },
    siteReviewCount: { type: Number, default: 120, min: 0 },

    // Where this store sells. Drives Stripe's currency, every formatted amount
    // in the admin UI, and the locale used for dates and emails.
    region: {
        currency: { type: String, default: "CAD" },
        locale: { type: String, default: "en-CA" },
        country: { type: String, default: "CA" },
    },

    checkout: {
        allowedCountries: { type: [String], default: ["CA", "US"] },
        // "automatic" hands tax calculation to Stripe Tax; "none" omits it.
        taxMode: { type: String, enum: ["automatic", "none"], default: "automatic" },
        allowPromotionCodes: { type: Boolean, default: true },
        collectPhoneNumber: { type: Boolean, default: true },
        billingAddressCollection: { type: String, enum: ["auto", "required"], default: "auto" },
        createInvoice: { type: Boolean, default: true },
        customerCreation: { type: String, enum: ["if_required", "always"], default: "if_required" },
        successPath: { type: String, default: "/payment-success" },
        cancelPath: { type: String, default: "/cart" },
        subscriptionSuccessPath: { type: String, default: "/payment-success?type=subscription" },
        subscriptionCancelPath: { type: String, default: "/products#pantry-club" },
        customProductSuccessPath: { type: String, default: "/custom-order?success=true" },
        customProductCancelPath: { type: String, default: "/custom-order" },
        // Floor for build-your-own products, in major units of the store currency.
        customProductMinPrice: { type: Number, default: 25 },
        customProductCollectShipping: { type: Boolean, default: false },
        // 0 disables the check.
        orderMinimum: { type: Number, default: 0 },
        // "legacy": unchanged checkout/webhook/manual-order behaviour.
        // "server": campaigns apply; prices are re-derived from the DB.
        // See lib/campaigns and docs/campaigns.md before switching.
        pricingMode: { type: String, enum: ["legacy", "server"], default: "legacy" },
    },

    shipping: {
        enabled: { type: Boolean, default: true },
        // Subtotal at or above which shipping is free. 0 disables it.
        freeShippingThreshold: { type: Number, default: 0 },
        rates: {
            type: [ShippingRateSchema],
            default: () => [
                {
                    label: "Standard Shipping",
                    amount: 5.99,
                    minDeliveryDays: 2,
                    maxDeliveryDays: 7,
                    countries: [],
                },
            ],
        },
    },

    wholesale: {
        minQuantity: { type: Number, default: 3 },
    },

    updatedAt: { type: Date, default: Date.now },
});

const Setting = mongoose.models.Setting || mongoose.model("Setting", SettingSchema);

export default Setting;
