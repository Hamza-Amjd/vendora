import { NextRequest, NextResponse } from "next/server";
import { getStoreConfig } from "@/lib/store-config";

import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getTenantSecrets, tenantStoreUrl } from "@/lib/platform/tenants";
export async function OPTIONS(req: NextRequest) {
    return withCors(req, new NextResponse(null, { status: 204 }));
}

export const POST = async (req: NextRequest) => {
    try {
        const { customerInfo, shippingAddress } = await req.json();

        if (!customerInfo?.email || !shippingAddress) {
            return new NextResponse("Not enough data to create membership", { status: 400 });
        }

        const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Subscription, Setting } = ctx.models;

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
            const storeUrl = tenantStoreUrl(ctx.tenant);
            const statusLink = storeUrl
                ? new URL(`/pantry-club/status?subscription_id=${newSubscription._id}`, storeUrl).toString()
                : undefined;

            const { getManualSubscriptionPlacedTemplate, getAdminOrderAlertTemplate } = await import("@/lib/email-templates");
            const { region } = await getStoreConfig(ctx);
            const { sendMail } = await import("@/lib/mailer");

            await sendMail(ctx.tenant, customerInfo.email,
                `Pantry Club Membership Received — Payment Instructions`,
                getManualSubscriptionPlacedTemplate(newSubscription, settings?.manualPaymentInstructions || "", statusLink, region)
            );

            const adminEmail = getTenantSecrets(ctx.tenant).smtpUser;
            if (adminEmail) {
                await sendMail(ctx.tenant, adminEmail,
                    `New manual Pantry Club signup — awaiting payment`,
                    getAdminOrderAlertTemplate(
                        { _id: newSubscription._id, totalAmount: newSubscription.planPrice },
                        customerInfo,
                        region
                    )
                );
            }
        } catch (emailErr) {
            console.error("Failed to send manual subscription emails:", emailErr);
        }

        return withCors(req, NextResponse.json(newSubscription, { status: 200 }));
    } catch (err) {
        console.log("[manual_subscription_POST]", err);
        return new NextResponse("Failed to create the membership", { status: 500 });
    }
};
