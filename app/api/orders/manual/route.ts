import { itemsSubtotal, roundMoney } from "@/lib/orderTotals";
import { getStoreConfig } from "@/lib/store-config";
import { NextRequest, NextResponse } from "next/server";

import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getTenantSecrets, tenantStoreUrl } from "@/lib/platform/tenants";
import { fromMinorUnits } from "@/lib/currency";
import { buildQuote } from "@/lib/pricing/quote";
import { redeemCode } from "@/lib/campaigns/codes";
export async function OPTIONS(req: NextRequest) {
    return await withCors(req, new NextResponse(null, { status: 204 }));
}

export const POST = async (req: NextRequest) => {
    try {
        const { cartItems, customerInfo, shippingAddress, paymentMethod, totalAmount, shippingAmount, codes } = await req.json();

        if (!cartItems || !customerInfo || !shippingAddress || !paymentMethod) {
            return new NextResponse("Not enough data to create order", { status: 400 });
        }

        const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Customer, Order, Setting, CampaignCode } = ctx.models;
    const config = await getStoreConfig(ctx);

        let orderItems: any[];
        let resolvedShipping: number;
        let resolvedTotal: number;
        let appliedCampaigns: any[] | undefined;
        let discountAmount = 0;
        let redeemedCodeIds: string[] = [];

        if (config.checkout.pricingMode === "server") {
            // Same pricing path as server-mode checkout (lib/pricing/quote.ts):
            // re-priced from the DB and campaign-evaluated, never trusting the
            // client's totalAmount/shippingAmount — see docs/campaigns.md.
            const quote = await buildQuote(
                ctx,
                config,
                { items: cartItems, email: customerInfo?.email, codes: Array.isArray(codes) ? codes.slice(0, 5) : undefined },
                { fresh: true }
            );

            if (quote.invalid.length > 0 || quote.lines.length === 0) {
                return new NextResponse("Some items in your cart are no longer available", { status: 400 });
            }

            const currency = config.region.currency;
            orderItems = quote.lines.map((l) => ({
                product: l.productId,
                title: l.title,
                image: l.image,
                price: roundMoney(fromMinorUnits(l.unitPrice, currency)),
                color: l.color || "N/A",
                size: l.size || "N/A",
                quantity: l.quantity,
                discountAmount: l.discount ? roundMoney(fromMinorUnits(l.discount, currency)) : undefined,
            }));
            for (const gift of quote.gifts) {
                orderItems.push({
                    product: gift.productId,
                    title: `${gift.title} (Free Gift)`,
                    image: "",
                    price: roundMoney(fromMinorUnits(gift.unitPrice, currency)),
                    color: "N/A",
                    size: gift.size || "N/A",
                    quantity: gift.quantity,
                    isGift: true,
                });
            }

            resolvedShipping = quote.totals.cheapestShipping !== null
                ? roundMoney(fromMinorUnits(quote.totals.cheapestShipping, currency))
                : 0;
            discountAmount = roundMoney(fromMinorUnits(quote.totals.merchandiseDiscount, currency));
            resolvedTotal = roundMoney(
                fromMinorUnits(quote.totals.subtotal - quote.totals.merchandiseDiscount + (quote.totals.cheapestShipping ?? 0), currency)
            );
            appliedCampaigns = quote.applied.map((a) => ({
                campaign: a.campaignId.startsWith("builtin:") ? undefined : a.campaignId,
                builtin: a.campaignId.startsWith("builtin:") ? a.campaignId.slice("builtin:".length) : undefined,
                title: a.title,
                type: a.type,
                code: a.code,
                amount: roundMoney(fromMinorUnits(a.amount, currency)),
                shippingDiscount: roundMoney(fromMinorUnits(a.shippingDiscount, currency)),
            }));
            redeemedCodeIds = quote.applied.map((a) => a.codeId).filter((id): id is string => Boolean(id));
        } else {
            orderItems = cartItems.map((item: any) => ({
                product: item._id || item.id,
                title: item.title || "Product",
                image: item.media?.[0] || item.images?.[0] || "",
                price: Number(item.price) || 0,
                color: item.color || "N/A",
                size: item.size?.name || item.size || "N/A",
                quantity: item.quantity,
            }));

            const subtotal = itemsSubtotal(orderItems);
            resolvedShipping = Number.isFinite(Number(shippingAmount))
                ? roundMoney(Number(shippingAmount))
                : roundMoney(Math.max(0, Number(totalAmount) - subtotal));
            resolvedTotal = totalAmount;
        }

        // Legacy mode's Order document is intentionally identical to before
        // this file gained server-mode pricing — no channel/pricingMode/
        // discountAmount/appliedCampaigns are set, so a legacy store's
        // orders are byte-for-byte unchanged.
        const serverModeFields =
            config.checkout.pricingMode === "server"
                ? {
                      discountAmount,
                      channel: "manual" as const,
                      pricingMode: "server" as const,
                      ...(appliedCampaigns?.length ? { appliedCampaigns } : {}),
                  }
                : {};

        const newOrder = new Order({
            customerEmail: customerInfo.email,
            products: orderItems,
            shippingAddress,
            shippingRate: resolvedShipping > 0 ? "standard" : "0",
            shippingAmount: resolvedShipping,
            totalAmount: resolvedTotal,
            paymentMethod: paymentMethod,
            status: "Pending", // Manual payments need verification
            ...serverModeFields,
        });

        await newOrder.save();

        for (const codeId of redeemedCodeIds) {
            await redeemCode(CampaignCode, codeId, String(newOrder._id)).catch((err) =>
                console.error("Failed to mark code redeemed:", err)
            );
        }

        let customer = await Customer.findOne({ email: customerInfo.email });

        if (customer) {
            if (!customer.orders) {
                customer.orders = [];
            }
            customer.orders.push(newOrder._id);
            await customer.save();
        } else if (customerInfo.email) {
            // Create customer record using email
            customer = new Customer({
                ...customerInfo,
                orders: [newOrder._id],
            });
            await customer.save();
        }

        // Email the customer a receipt with their Order ID and a direct link back to the
        // payment-instructions page — this is the customer's durable way back to their order
        // even if they close the tab or clear browser storage, since nothing else does this
        // for manual (e-transfer/bank) orders.
        try {
            const settings = await Setting.findOne();
            const storeUrl = tenantStoreUrl(ctx.tenant);
            const orderLink = storeUrl
                ? new URL(`/payment-success?method=manual&order_id=${newOrder._id}`, storeUrl).toString()
                : undefined;

            const { getManualOrderPlacedTemplate, getAdminOrderAlertTemplate } = await import("@/lib/email-templates");
            const { region } = await getStoreConfig(ctx);
            const { sendMail } = await import("@/lib/mailer");
            const { createNotification } = await import("@/lib/notifications");

            if (customerInfo.email) {
                await sendMail(ctx.tenant, customerInfo.email,
                    `Order Received #${newOrder._id.toString().slice(-6).toUpperCase()} — Payment Instructions`,
                    getManualOrderPlacedTemplate(newOrder, settings?.manualPaymentInstructions || "", orderLink, region)
                );
            }

            const adminEmail = getTenantSecrets(ctx.tenant).smtpUser;
            if (adminEmail) {
                await sendMail(ctx.tenant, adminEmail,
                    `New manual order #${newOrder._id.toString().slice(-6).toUpperCase()} — awaiting payment`,
                    getAdminOrderAlertTemplate(newOrder, customerInfo, region)
                );
            }

            await createNotification({
                tenantSlug: ctx.tenant.slug,
                type: "order.created",
                title: "New order received",
                message: `Manual order #${newOrder._id.toString().slice(-6).toUpperCase()} — awaiting payment`,
                link: `/orders/${newOrder._id}`,
                relatedId: String(newOrder._id),
                relatedType: "order",
                data: {
                    orderNumber: newOrder._id.toString().slice(-6).toUpperCase(),
                    amount: totalAmount,
                    customerEmail: customerInfo.email,
                    channel: "manual",
                },
            });
        } catch (emailErr) {
            console.error("Failed to send manual order emails:", emailErr);
        }

        return withCors(req, NextResponse.json(newOrder, { status: 200 }));
    } catch (err) {
        console.log("[manual_order_POST]", err);
        return new NextResponse("Failed to create the order", { status: 500 });
    }
};
