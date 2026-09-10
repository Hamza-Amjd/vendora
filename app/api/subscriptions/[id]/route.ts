import { NextRequest, NextResponse } from "next/server";
import { getStoreConfig } from "@/lib/store-config";

import { filterFieldsForCaller } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getTenantSecrets } from "@/lib/platform/tenants";
export const GET = async (req: NextRequest, props: { params: Promise<{ id: string }> }) => {
  const params = await props.params;
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Subscription } = ctx.models;

    const subscription = await Subscription.findById(params.id);

    if (!subscription) {
      return new NextResponse(JSON.stringify({ message: "Subscription Not Found" }), { status: 404 });
    }

    return NextResponse.json({ subscriptionDetails: subscription }, { status: 200 });
  } catch (err) {
    console.log("[subscriptionId_GET]", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
};

export const POST = async (req: NextRequest, props: { params: Promise<{ id: string }> }) => {
  const params = await props.params;
  try {
    const rawBody = await req.json();
    const { data: body, rejected } = filterFieldsForCaller(req, rawBody, [
      "paymentProofUrl",
    ]);
    if (rejected.length) {
      return NextResponse.json(
        { message: `Not allowed to set: ${rejected.join(", ")}` },
        { status: 403 }
      );
    }
    const { paymentStatus, paymentProofUrl } = body;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Subscription } = ctx.models;

    const subscription = await Subscription.findById(params.id);
    if (!subscription) {
      return new NextResponse(JSON.stringify({ message: "Subscription Not Found" }), { status: 404 });
    }

    const isNewPaymentProof = paymentProofUrl && paymentProofUrl !== subscription.paymentProofUrl;
    if (paymentStatus) subscription.paymentStatus = paymentStatus;
    if (paymentProofUrl) {
      subscription.paymentProofUrl = paymentProofUrl;
      subscription.paymentProofUploadedAt = new Date();
    }

    await subscription.save();

    if (isNewPaymentProof) {
      try {
        const adminEmail = getTenantSecrets(ctx.tenant).smtpUser;
        if (adminEmail) {
          const { getPaymentProofUploadedTemplate } = await import("@/lib/email-templates");
          const { sendMail } = await import("@/lib/mailer");
          await sendMail(ctx.tenant, adminEmail,
            `Payment proof uploaded - Pantry Club #${subscription._id.toString().slice(-6).toUpperCase()}`,
            getPaymentProofUploadedTemplate({
              _id: subscription._id,
              customerEmail: subscription.customerEmail,
              totalAmount: subscription.planPrice,
              paymentProofUrl: subscription.paymentProofUrl,
            }, (await getStoreConfig(ctx)).region)
          );
        }
      } catch (emailErr) {
        console.error("Failed to send payment-proof notification email:", emailErr);
      }
    }

    return NextResponse.json(subscription, { status: 200 });
  } catch (err) {
    console.log("[subscriptionId_POST]", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";
