import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { resolveNotificationScope } from "@/lib/notifications";
import { platformModels } from "@/lib/platform/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;

    const scope = await resolveNotificationScope(req, auth.session);
    if (!scope) {
      return NextResponse.json({ message: "All notifications marked as read", modifiedCount: 0 });
    }

    const { Notification } = await platformModels();
    const result = await Notification.updateMany(
      { tenantSlug: scope.tenantSlug, "readBy.user": { $ne: scope.adminUserId } },
      { $push: { readBy: { user: scope.adminUserId, readAt: new Date() } } }
    );

    return NextResponse.json({
      message: "All notifications marked as read",
      modifiedCount: result.modifiedCount ?? 0,
    });
  } catch (error: any) {
    console.error("Error marking all notifications as read:", error);
    return NextResponse.json({ error: "Failed to mark all notifications as read" }, { status: 500 });
  }
}
