import webpush from "web-push";

import { platformModels } from "./platform/models";

let configured = false;

function ensureConfigured() {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT!,
    process.env.VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  configured = true;
}

export type PushPayload = { title: string; message: string; link: string };

/**
 * Best-effort fan-out to every device an admin of this tenant has opted
 * into push on. Never awaited by a caller on a request path (see
 * lib/notifications.ts) - this can be a loop of several external HTTP
 * calls. A subscription the push service reports as gone (404/410) is
 * deleted here so dead subscriptions don't accumulate; anything else is
 * just logged, matching the no-retry-queue decision in the spec.
 */
export async function sendPushToTenant(tenantSlug: string, payload: PushPayload): Promise<void> {
  try {
    ensureConfigured();
    const { PushSubscription } = await platformModels();
    const subscriptions = await PushSubscription.find({ tenantSlug }).lean();

    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys },
            JSON.stringify(payload)
          );
        } catch (err: any) {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: sub._id });
          } else {
            console.error(`[push] Failed to send to subscription ${sub._id}:`, err);
          }
        }
      })
    );
  } catch (err) {
    console.error(`[push] sendPushToTenant failed for ${tenantSlug}:`, err);
  }
}
