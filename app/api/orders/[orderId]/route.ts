import { NextRequest, NextResponse } from "next/server";

import { filterFieldsForCaller } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getTenantSecrets } from "@/lib/platform/tenants";
const isOrderId = (value: string) => /^[a-fA-F0-9]{24}$/.test(value);

export const GET = async (req: NextRequest, props: { params: Promise<{ orderId: string }> }) => {
  const params = await props.params;
  try {
    if (!isOrderId(params.orderId)) {
      return NextResponse.json({ message: "Order Not Found" }, { status: 404 });
    }

    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Customer, Order, Product } = ctx.models;
    const orderDetails = await Order.findById(params.orderId).populate({
      path: "products.product",
      model: Product
    })

    if (!orderDetails) {
      return new NextResponse(JSON.stringify({ message: "Order Not Found" }), { status: 404 })
    }

    const customer = await Customer.findOne({ email: orderDetails.customerEmail })

    return NextResponse.json({ orderDetails, customer }, { status: 200 })
  } catch (err) {
    console.log("[orderId_GET]", err)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const POST = async (req: NextRequest, props: { params: Promise<{ orderId: string }> }) => {
  const params = await props.params;
  try {
    if (!isOrderId(params.orderId)) {
      return NextResponse.json({ message: "Order Not Found" }, { status: 404 });
    }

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
    const { status, paymentStatus, trackingInfo, reason, paymentProofUrl } = body;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Customer, Order, Product } = ctx.models;
    const order = await Order.findById(params.orderId).populate({
      path: "products.product",
      model: Product
    })
    if (!order) {
      return new NextResponse(JSON.stringify({ message: "Order Not Found" }), { status: 404 })
    }

    const oldStatus = order.status;
    const isNewPaymentProof = paymentProofUrl && paymentProofUrl !== order.paymentProofUrl;
    if (status) order.status = status;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (trackingInfo) order.trackingInfo = trackingInfo;
    if (reason) order.reason = reason;
    if (paymentProofUrl) {
      order.paymentProofUrl = paymentProofUrl;
      order.paymentProofUploadedAt = new Date();
    }

    await order.save();

    // Nudge the store owner as soon as a customer uploads proof of payment — otherwise
    // a manual/e-transfer order can sit unverified with nobody knowing to check it.
    if (isNewPaymentProof) {
      try {
        const adminEmail = getTenantSecrets(ctx.tenant).smtpUser;
        if (adminEmail) {
          const { getPaymentProofUploadedTemplate } = await import("@/lib/email-templates");
          const { sendMail } = await import("@/lib/mailer");
          await sendMail(ctx.tenant, adminEmail,
            `Payment proof uploaded - Order #${order._id.toString().slice(-6).toUpperCase()}`,
            getPaymentProofUploadedTemplate(order)
          );
        }
      } catch (emailErr) {
        console.error("Failed to send payment-proof notification email:", emailErr);
      }
    }

    // Trigger emails if status changed
    if (status && status !== oldStatus && ["Processing", "Shipped", "Delivered", "Cancelled", "Returned"].includes(status)) {
      try {
        const customer = await Customer.findOne({ email: order.customerEmail });
        const email = customer?.email || order.shippingAddress?.email;

        if (email) {
          const { getOrderUpdateTemplate } = await import("@/lib/email-templates");
          const { sendMail } = await import("@/lib/mailer");

          await sendMail(ctx.tenant, email,
            `${status} Update - Order #${order._id.toString().slice(-6).toUpperCase()}`,
            getOrderUpdateTemplate(order, status, trackingInfo, reason)
          );
        }
      } catch (emailErr) {
        console.error("Failed to send status update email:", emailErr);
      }
    }

    return NextResponse.json(order, { status: 200 });
  } catch (err) {
    console.log("[orderId_POST]", err)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const dynamic = "force-dynamic";
