import Subscription from "@/lib/models/Subscription";
import Setting from "@/lib/models/Setting";
import { connectToDB } from "@/lib/mongoDB";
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
        const { customerInfo, shippingAddress } = await req.json();

        if (!customerInfo?.email || !shippingAddress) {
            return new NextResponse("Not enough data to create membership", { status: 400 });
        }

        await connectToDB();

        const settings = await Setting.findOne();

        const newSubscription = new Subscription({
            customerEmail: customerInfo.email,
            customerName: customerInfo.name || "",
            phone: customerInfo.phone || "",
            shippingAddress,
            planName: settings?.pantryClubPlanName || "Pantry Club",
            planPrice: settings?.pantryClubPrice || 0,
            paymentMethod: "manual",
            paymentStatus: "Pending",
            status: "active",
        });

        await newSubscription.save();

        try {
            const storeUrl = process.env.ECOMMERCE_STORE_URL;
            const statusLink = storeUrl
                ? new URL(`/pantry-club/status?subscription_id=${newSubscription._id}`, storeUrl).toString()
                : undefined;

            const { getManualSubscriptionPlacedTemplate, getAdminOrderAlertTemplate } = await import("@/lib/email-templates");
            const { sendMail } = await import("@/lib/mailer");

            await sendMail(
                customerInfo.email,
                `Pantry Club Membership Received — Payment Instructions`,
                getManualSubscriptionPlacedTemplate(newSubscription, settings?.manualPaymentInstructions || "", statusLink)
            );

            const adminEmail = process.env.SMTP_USER;
            if (adminEmail) {
                await sendMail(
                    adminEmail,
                    `New manual Pantry Club signup — awaiting payment`,
                    getAdminOrderAlertTemplate(
                        { _id: newSubscription._id, totalAmount: newSubscription.planPrice },
                        customerInfo
                    )
                );
            }
        } catch (emailErr) {
            console.error("Failed to send manual subscription emails:", emailErr);
        }

        return NextResponse.json(newSubscription, { status: 200, headers: corsHeaders });
    } catch (err) {
        console.log("[manual_subscription_POST]", err);
        return new NextResponse("Failed to create the membership", { status: 500 });
    }
};
