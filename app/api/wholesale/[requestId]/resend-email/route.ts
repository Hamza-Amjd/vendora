import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { getStoreConfig } from "@/lib/store-config";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getWholesaleConfirmationTemplate, getWholesaleStatusUpdateTemplate } from "@/lib/email-templates";
import { sendMail } from "@/lib/mailer";

export async function POST(req: NextRequest, props: { params: Promise<{ requestId: string }> }) {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { WholesaleRequest } = ctx.models;

    const requestId = params.requestId;
    const body = await req.json().catch(() => ({}));
    const type = body.type === "status" ? "status" : "confirmation";

    const request = await WholesaleRequest.findById(requestId).populate(
      "products.productId"
    );

    if (!request) {
      return NextResponse.json(
        { error: "Wholesale request not found" },
        { status: 404 }
      );
    }

    if (!request.email) {
      return NextResponse.json(
        { error: "No email on request" },
        { status: 400 }
      );
    }

    if (type === "confirmation") {
      const subject = `We received your wholesale request – #${request._id.toString().slice(-6).toUpperCase()}`;
      const { region } = await getStoreConfig(ctx);
      const html = getWholesaleConfirmationTemplate(request, region);
      await sendMail(ctx.tenant, request.email, subject, html);
    } else {
      const subject = `Wholesale request ${request.status} – #${request._id.toString().slice(-6).toUpperCase()}`;
      const { region } = await getStoreConfig(ctx);
      const html = getWholesaleStatusUpdateTemplate(
        request,
        request.status,
        request.adminNotes,
        region
      );
      await sendMail(ctx.tenant, request.email, subject, html);
    }

    return NextResponse.json({
      message: type === "confirmation" ? "Confirmation email sent" : "Status email sent",
    });
  } catch (error: any) {
    console.error("Error resending wholesale email:", error);
    return NextResponse.json(
      { error: "Failed to send email" },
      { status: 500 }
    );
  }
}
