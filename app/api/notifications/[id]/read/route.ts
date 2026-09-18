import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { resolveNotificationScope } from "@/lib/notifications";
import { platformModels } from "@/lib/platform/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;

    const scope = await resolveNotificationScope(req, auth.session);
    if (!scope) {
      return NextResponse.json({ error: "No signed-in store for this request" }, { status: 400 });
    }

    const { Notification } = await platformModels();

    // Scoping by tenantSlug here is the cross-tenant guard - a notification
    // id from another tenant 404s rather than confirming it exists.
    const existing = await Notification.findOne({ _id: params.id, tenantSlug: scope.tenantSlug });
    if (!existing) {
      return NextResponse.json({ message: "Notification not found" }, { status: 404 });
    }

    await Notification.updateOne(
      { _id: params.id, "readBy.user": { $ne: scope.adminUserId } },
      { $push: { readBy: { user: scope.adminUserId, readAt: new Date() } } }
    );

    return NextResponse.json({ message: "Marked as read" });
  } catch (error: any) {
    console.error("Error marking notification as read:", error);
    return NextResponse.json({ error: "Failed to mark notification as read" }, { status: 500 });
  }
}
