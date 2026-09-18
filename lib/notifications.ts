import type { NextRequest } from "next/server";

import type { SessionPayload } from "./admin-auth";
import { ALL_TENANTS, platformModels } from "./platform/models";
import { sendPushToTenant } from "./push";
import { publishNotificationEvent } from "./pusher/server";
import { STORE_COOKIE } from "./tenant-context";

export type NotificationType = "order.created" | "wholesale.created" | "wholesale.status_changed";

export type CreateNotificationInput = {
  tenantSlug: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  relatedId: string;
  relatedType: "order" | "wholesaleRequest";
  data?: Record<string, unknown>;
  /** Pre-mark as read for the admin who caused this event (e.g. the admin
   *  who changed a wholesale request's status) so they don't see their own
   *  action as an unread badge. */
  readByUserId?: string;
};

/**
 * Call-and-forget, like `sendMail`: notification failures must never break
 * the request that triggered them (an order/wholesale write path). Errors
 * are swallowed and logged here so every call site stays as simple as the
 * existing email-trigger calls it sits beside.
 */
export async function createNotification(input: CreateNotificationInput): Promise<void> {
  const tenantSlug = input.tenantSlug.toLowerCase().trim();
  let createdId: string | null = null;
  let createdAt = new Date();

  try {
    const { Notification } = await platformModels();
    const doc = await Notification.create({
      tenantSlug,
      type: input.type,
      title: input.title,
      message: input.message,
      link: input.link,
      relatedId: input.relatedId,
      relatedType: input.relatedType,
      data: input.data ?? {},
      readBy: input.readByUserId ? [{ user: input.readByUserId, readAt: new Date() }] : [],
    });
    createdId = String(doc._id);
    createdAt = doc.createdAt;
  } catch (err) {
    console.error(`[notifications] Failed to create "${input.type}" notification for ${tenantSlug}:`, err);
    return;
  }

  // Realtime: tell any open dashboard tab immediately. Awaited (it's one
  // fast HTTP call) but never throws into this function's caller.
  await publishNotificationEvent(tenantSlug, {
    id: createdId,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link,
    createdAt: createdAt.toISOString(),
    read: false,
  });

  // Device push: fire-and-forget. Sending to N subscriptions is a loop of
  // external calls and must never add latency to the caller's request.
  sendPushToTenant(tenantSlug, { title: input.title, message: input.message, link: input.link }).catch(
    (err) => console.error(`[notifications] Push fan-out failed for ${tenantSlug}:`, err)
  );
}

/**
 * Resolves which tenant a notification API call is scoped to, plus the
 * caller's AdminUser id (the session cookie only carries username/tid, not
 * a Mongo _id). Mirrors the tenant-slug resolution in lib/session-server.ts.
 * Returns null when there's nothing to scope to (e.g. a superadmin who
 * hasn't picked a store yet) - callers should treat that as "nothing to
 * show," not an error.
 */
export async function resolveNotificationScope(
  request: NextRequest,
  session: SessionPayload
): Promise<{ tenantSlug: string; adminUserId: string } | null> {
  const tenantSlug = session.tid === ALL_TENANTS ? request.cookies.get(STORE_COOKIE)?.value || "" : session.tid;
  if (!tenantSlug) return null;

  const { AdminUser } = await platformModels();
  const me = await AdminUser.findOne({ username: session.sub }, { _id: 1 }).lean<{ _id: unknown } | null>();
  if (!me) return null;

  return { tenantSlug, adminUserId: String(me._id) };
}
