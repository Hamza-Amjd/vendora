import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { getStoreConfig } from "@/lib/store-config";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getWholesaleStatusUpdateTemplate } from "@/lib/email-templates";
import { sendMail } from "@/lib/mailer";
import { createNotification, resolveNotificationScope } from "@/lib/notifications";

export async function GET(req: NextRequest, props: { params: Promise<{ requestId: string }> }) {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { WholesaleRequest } = ctx.models;
    
    const wholesaleRequest = await WholesaleRequest.findById(params.requestId)
      .populate("products.productId");
    
    if (!wholesaleRequest) {
      return NextResponse.json(
        { error: "Wholesale request not found" },
        { status: 404 }
      );
    }
    
    return NextResponse.json(wholesaleRequest);
  } catch (error: any) {
    console.error("Error fetching wholesale request:", error);
    return NextResponse.json(
      { error: "Failed to fetch wholesale request" },
      { status: 500 }
    );
  }
}

const STATUS_EMAIL_TRIGGERS = ["reviewed", "approved", "rejected", "completed"];

export async function PUT(req: NextRequest, props: { params: Promise<{ requestId: string }> }) {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { WholesaleRequest } = ctx.models;

    const body = await req.json();
    const newStatus = body.status;

    const existing = await WholesaleRequest.findById(params.requestId);
    if (!existing) {
      return NextResponse.json(
        { error: "Wholesale request not found" },
        { status: 404 }
      );
    }

    const oldStatus = existing.status;

    // If status is being updated, add review timestamp and status history
    if (newStatus && newStatus !== "pending") {
      body.reviewedAt = new Date();
      body.reviewedBy = "admin";
    }
    if (newStatus && newStatus !== oldStatus) {
      body.$push = {
        statusHistory: {
          status: newStatus,
          at: new Date(),
          by: "admin",
          note: body.adminNotes ?? undefined,
        },
      };
    }

    const wholesaleRequest = await WholesaleRequest.findByIdAndUpdate(
      params.requestId,
      body,
      { new: true }
    ).populate("products.productId");

    if (!wholesaleRequest) {
      return NextResponse.json(
        { error: "Wholesale request not found" },
        { status: 404 }
      );
    }

    // Status changed to reviewed/approved/rejected/completed: email the
    // customer (if we have an address on file) and notify the tenant's admins.
    if (newStatus && newStatus !== oldStatus && STATUS_EMAIL_TRIGGERS.includes(newStatus)) {
      if (wholesaleRequest.email) {
        try {
          const subject = `Wholesale request ${newStatus} – #${wholesaleRequest._id.toString().slice(-6).toUpperCase()}`;
          const { region } = await getStoreConfig(ctx);
          const html = getWholesaleStatusUpdateTemplate(
            wholesaleRequest,
            newStatus,
            body.adminNotes,
            region
          );
          await sendMail(ctx.tenant, wholesaleRequest.email, subject, html);
        } catch (emailErr) {
          console.error("Failed to send wholesale status update email:", emailErr);
        }
      }

      try {
        const scope = await resolveNotificationScope(req, auth.session);
        await createNotification({
          tenantSlug: ctx.tenant.slug,
          type: "wholesale.status_changed",
          title: `Wholesale request ${newStatus}`,
          message: `${wholesaleRequest.contactName}'s request was marked ${newStatus}`,
          link: `/wholesale/${wholesaleRequest._id}`,
          relatedId: String(wholesaleRequest._id),
          relatedType: "wholesaleRequest",
          data: { contactName: wholesaleRequest.contactName, status: newStatus },
          // Pre-mark read for the admin who made the change - they don't
          // need an unread badge for their own action.
          readByUserId: scope?.adminUserId,
        });
      } catch (notifyErr) {
        console.error("Failed to create wholesale status notification:", notifyErr);
      }
    }

    return NextResponse.json(wholesaleRequest);
  } catch (error: any) {
    console.error("Error updating wholesale request:", error);
    return NextResponse.json(
      { error: "Failed to update wholesale request" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ requestId: string }> }) {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { WholesaleRequest } = ctx.models;
    
    const wholesaleRequest = await WholesaleRequest.findByIdAndDelete(params.requestId);
    
    if (!wholesaleRequest) {
      return NextResponse.json(
        { error: "Wholesale request not found" },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: "Wholesale request deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting wholesale request:", error);
    return NextResponse.json(
      { error: "Failed to delete wholesale request" },
      { status: 500 }
    );
  }
}
