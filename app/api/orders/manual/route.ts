import { itemsSubtotal, roundMoney } from "@/lib/orderTotals";
import { getStoreConfig } from "@/lib/store-config";
import { NextRequest, NextResponse } from "next/server";

import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getTenantSecrets, tenantStoreUrl } from "@/lib/platform/tenants";
export async function OPTIONS(req: NextRequest) {
    return await withCors(req, new NextResponse(null, { status: 204 }));
}

export const POST = async (req: NextRequest) => {
    try {
        const { cartItems, customerInfo, shippingAddress, paymentMethod, totalAmount, shippingAmount } = await req.json();

        if (!cartItems || !customerInfo || !shippingAddress || !paymentMethod) {
            return new NextResponse("Not enough data to create order", { status: 400 });
        }

        const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Customer, Order, Setting } = ctx.models;

        const orderItems = cartItems.map((item: any) => ({
            product: item._id || item.id,
            title: item.title || "Product",
            image: item.media?.[0] || item.images?.[0] || "",
            price: Number(item.price) || 0,
            color: item.color || "N/A",
            size: item.size?.name || item.size || "N/A",
            quantity: item.quantity,
        }));

        const subtotal = itemsSubtotal(orderItems);
        const resolvedShipping = Number.isFinite(Number(shippingAmount))
            ? roundMoney(Number(shippingAmount))
            : roundMoney(Math.max(0, Number(totalAmount) - subtotal));

        const newOrder = new Order({
            customerEmail: customerInfo.email,
            products: orderItems,
            shippingAddress,
            shippingRate: resolvedShipping > 0 ? "standard" : "0",
            shippingAmount: resolvedShipping,
            totalAmount: totalAmount,
            paymentMethod: paymentMethod,
            status: "Pending", // Manual payments need verification
        });

        await newOrder.save();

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
