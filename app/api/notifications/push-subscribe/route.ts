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
      return NextResponse.json({ error: "No signed-in store for this request" }, { status: 400 });
    }

    const body = await req.json();
    const endpoint: string | undefined = body?.endpoint;
    const keys: { p256dh?: string; auth?: string } | undefined = body?.keys;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return NextResponse.json({ error: "Invalid push subscription" }, { status: 400 });
    }

    const { PushSubscription } = await platformModels();
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        tenantSlug: scope.tenantSlug,
        adminUserId: scope.adminUserId,
        endpoint,
        keys: { p256dh: keys.p256dh, auth: keys.auth },
        userAgent: req.headers.get("user-agent") || "",
      },
      { upsert: true, setDefaultsOnInsert: true }
    );

    return NextResponse.json({ message: "Subscribed" });
  } catch (error) {
    console.error("Error saving push subscription:", error);
    return NextResponse.json({ error: "Failed to save subscription" }, { status: 500 });
  }
}
