import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { resolveNotificationScope } from "@/lib/notifications";
import { platformModels } from "@/lib/platform/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;

    const scope = await resolveNotificationScope(req, auth.session);
    if (!scope) {
      return NextResponse.json({ count: 0 });
    }

    const { Notification } = await platformModels();
    const count = await Notification.countDocuments({
      tenantSlug: scope.tenantSlug,
      readBy: { $not: { $elemMatch: { user: scope.adminUserId } } },
    });

    return NextResponse.json({ count });
  } catch (error: any) {
    console.error("Error fetching unread notification count:", error);
    return NextResponse.json({ error: "Failed to fetch unread count" }, { status: 500 });
  }
}
