import Customer from "@/lib/models/Customer";
import Order from "@/lib/models/Order";
import Setting from "@/lib/models/Setting";
import { connectToDB } from "@/lib/mongoDB";
import { itemsSubtotal, roundMoney } from "@/lib/orderTotals";
import { NextRequest, NextResponse } from "next/server";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
    return NextResponse.json({}, { headers: corsHeaders });
}

export const POST = async (req: NextRequest) => {
    try {
        const { cartItems, customerInfo, shippingAddress, paymentMethod, totalAmount, shippingAmount } = await req.json();

        if (!cartItems || !customerInfo || !shippingAddress || !paymentMethod) {
            return new NextResponse("Not enough data to create order", { status: 400 });
        }

        await connectToDB();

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
            const storeUrl = process.env.ECOMMERCE_STORE_URL;
            const orderLink = storeUrl
                ? new URL(`/payment-success?method=manual&order_id=${newOrder._id}`, storeUrl).toString()
                : undefined;

            const { getManualOrderPlacedTemplate, getAdminOrderAlertTemplate } = await import("@/lib/email-templates");
            const { sendMail } = await import("@/lib/mailer");

            if (customerInfo.email) {
                await sendMail(
                    customerInfo.email,
                    `Order Received #${newOrder._id.toString().slice(-6).toUpperCase()} — Payment Instructions`,
                    getManualOrderPlacedTemplate(newOrder, settings?.manualPaymentInstructions || "", orderLink)
                );
            }

            const adminEmail = process.env.SMTP_USER;
            if (adminEmail) {
                await sendMail(
                    adminEmail,
                    `New manual order #${newOrder._id.toString().slice(-6).toUpperCase()} — awaiting payment`,
                    getAdminOrderAlertTemplate(newOrder, customerInfo)
                );
            }
        } catch (emailErr) {
            console.error("Failed to send manual order emails:", emailErr);
        }

        return NextResponse.json(newOrder, { status: 200, headers: corsHeaders });
    } catch (err) {
        console.log("[manual_order_POST]", err);
        return new NextResponse("Failed to create the order", { status: 500 });
    }
};
