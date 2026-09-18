import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { resolveNotificationScope } from "@/lib/notifications";
import { tenantNotificationChannel } from "@/lib/pusher/channel";
import { getPusherServer } from "@/lib/pusher/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;

    const scope = await resolveNotificationScope(req, auth.session);
    if (!scope) {
      return NextResponse.json({ message: "No signed-in store for this request" }, { status: 403 });
    }

    // pusher-js's default authTransport ("ajax") POSTs form-urlencoded body.
    const form = await req.formData();
    const socketId = String(form.get("socket_id") || "");
    const channelName = String(form.get("channel_name") || "");

    // The critical guard: only authorize the channel that belongs to this
    // admin's own (or currently-switched-to) tenant, never one they name.
    if (!socketId || channelName !== tenantNotificationChannel(scope.tenantSlug)) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const authResponse = getPusherServer().authorizeChannel(socketId, channelName);
    return NextResponse.json(authResponse);
  } catch (error) {
    console.error("Error authorizing Pusher channel:", error);
    return NextResponse.json({ error: "Failed to authorize channel" }, { status: 500 });
  }
}
