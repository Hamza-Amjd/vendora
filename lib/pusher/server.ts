import Pusher from "pusher";

import { tenantNotificationChannel } from "./channel";

let client: Pusher | null = null;

/** Lazily-constructed singleton - avoids re-reading env vars / reconnecting
 *  on every hot-reload in dev, and every serverless invocation reuses the
 *  same module-scope instance within a warm lambda. */
export function getPusherServer(): Pusher {
  if (!client) {
    client = new Pusher({
      appId: process.env.PUSHER_APP_ID!,
      key: process.env.PUSHER_KEY!,
      secret: process.env.PUSHER_SECRET!,
      cluster: process.env.PUSHER_CLUSTER!,
      useTLS: true,
    });
  }
  return client;
}

/**
 * Call-and-forget-if-it-fails, like `createNotification`'s own Mongo write:
 * a Pusher outage must never break the order/wholesale request that
 * triggered this. Callers await it (it's one fast HTTP call) but the error
 * is swallowed here so a failure never propagates.
 */
export async function publishNotificationEvent(tenantSlug: string, payload: unknown): Promise<void> {
  try {
    await getPusherServer().trigger(tenantNotificationChannel(tenantSlug), "notification:new", payload);
  } catch (err) {
    console.error(`[pusher] Failed to publish notification event for ${tenantSlug}:`, err);
  }
}
