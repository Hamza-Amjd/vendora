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
      return NextResponse.json({ message: "Unsubscribed" });
    }

    const body = await req.json();
    const endpoint: string | undefined = body?.endpoint;
    if (!endpoint) {
      return NextResponse.json({ error: "endpoint is required" }, { status: 400 });
    }

    const { PushSubscription } = await platformModels();
    await PushSubscription.deleteOne({
      endpoint,
      tenantSlug: scope.tenantSlug,
      adminUserId: scope.adminUserId,
    });

    return NextResponse.json({ message: "Unsubscribed" });
  } catch (error) {
    console.error("Error removing push subscription:", error);
    return NextResponse.json({ error: "Failed to remove subscription" }, { status: 500 });
  }
}
