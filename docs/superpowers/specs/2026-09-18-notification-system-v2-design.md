# Notification System v2 — Real-time + Device Push

## Context

v1 (already shipped) gives admins an in-app notification bell backed by a
`Notification` collection in the platform DB, populated on new orders and
wholesale events, refreshed by polling `GET /api/notifications/unread-count`
every 45s. That was deliberately minimal — every open design question was
resolved toward the simplest option. Feedback: that's not "the best system,"
and it's missing the ability to notify an admin who isn't looking at the
dashboard at all.

This spec upgrades delivery without touching what triggers a notification
(still just: new order, new wholesale request, wholesale status change — v1's
`createNotification()` call sites are unchanged) or where it's stored (still
the platform-DB `Notification` collection, still the source of truth for the
in-app list/history).

## Goals

1. An open dashboard tab updates **instantly** when an event fires — no
   polling wait.
2. An admin who does **not** have the dashboard open gets an OS-level
   notification popup on their device (desktop or mobile browser), if they've
   opted in.
3. The in-app experience matches what a "good" notification inbox looks like
   elsewhere (Slack/GitHub/Linear): live toast, grouped list, per-type icons,
   read/unread filter, tab-title badge.

## Non-goals (unchanged from v1, reconfirmed)

- No new event types yet (tenant lifecycle, system health, more Stripe
  events) — this spec is delivery-only. Adding an event type later is just
  another `createNotification()` call site.
- No customer-facing notifications — customers still get email only.
- No guaranteed-delivery retry queue for push — best-effort, matching how
  `sendMail` already behaves. A missed push is not catastrophic: the in-app
  list is always the source of truth.
- Not a full installable PWA — we add the minimum service worker needed for
  push, not an offline-cache/manifest/installable app shell.

## Architecture

`createNotification()` (`lib/notifications.ts`) keeps writing the Mongo doc
first — that write is what already exists and remains authoritative. It then
fans out over two channels:

1. **Realtime (Pusher Channels)** — immediately after the write, `trigger()`
   an event on a private, tenant-scoped channel:
   `private-tenant-<tenantSlug>-notifications`. Any dashboard tab subscribed
   to that channel receives the notification payload the instant it's sent —
   no polling. This call is awaited and wrapped in try/catch (consistent
   with how `createNotification` already treats its own Mongo write:
   best-effort, never throws into the caller).
2. **Web Push** (`web-push` npm package + VAPID keys — a browser standard,
   no vendor account needed) — fans out to every `PushSubscription` document
   belonging to an admin of that tenant who has push enabled. This is
   **fire-and-forget, not awaited** — sending to N subscriptions is a loop of
   external HTTP calls and must never add latency to the request that
   triggered the notification (e.g. the Stripe webhook handler).

Both fan-outs live inside `createNotification()`, so none of the four
existing trigger call sites (`app/api/webhooks/route.ts`,
`app/api/orders/manual/route.ts`, `app/api/wholesale/route.ts`,
`app/api/wholesale/[requestId]/route.ts`) change.

### Why Pusher over Ably/Supabase Realtime/a custom SSE bridge

The app is deployed on Vercel (serverless — confirmed via `.vercel/`), so no
connection survives between requests; genuine real-time to a browser tab
requires an external relay. Pusher Channels: free tier (200k msgs/day, 100
concurrent connections) comfortably covers admin-dashboard traffic, has a
first-party Next.js-friendly SDK pair (`pusher` server, `pusher-js` client),
and is the most common pairing for this exact pattern. Ably is a reasonable
alternative with a larger free message quota, but there's no reason here to
need it. Supabase Realtime would mean adopting a second database purely for
this, which doesn't fit a Mongo app.

## Data model additions

**`lib/platform/models.ts`** — new `pushSubscriptionSchema`, registered
through `platformModels()` exactly like `Notification`:

```ts
{
  tenantSlug: string,       // scope guard, same pattern as Notification
  adminUserId: ObjectId,    // ref AdminUser — same platform DB, safe to ref
  endpoint: string,         // unique — the browser's push endpoint URL
  keys: { p256dh: string, auth: string },
  userAgent: string,        // for the "manage devices" list, informational only
  createdAt: Date,
}
```

One admin can have several subscriptions (multiple browsers/devices).
`endpoint` is unique — resubscribing from the same browser upserts rather
than duplicates.

## API additions

- `POST /api/notifications/push-subscribe` — `requireAdmin`, body is the
  browser's `PushSubscription.toJSON()`; upserts a `PushSubscription` scoped
  via `resolveNotificationScope` (same helper v1 already built).
- `POST /api/notifications/push-unsubscribe` — removes the subscription
  matching `endpoint` for the current admin.
- `GET /api/pusher/auth` — Pusher's private-channel auth callback.
  `requireAdmin`, then verifies the requested channel name's tenant slug
  matches `resolveNotificationScope(req, session).tenantSlug` before
  authorizing — this is the guard that stops one tenant's admin from
  subscribing to another tenant's channel by guessing the slug.
- `GET /api/notifications/vapid-public-key` — tiny endpoint returning the
  public VAPID key so the client doesn't need it baked into a
  `NEXT_PUBLIC_*` env var (keeps key rotation server-side only).

v1's four endpoints (`GET /api/notifications`, `GET .../unread-count`,
`POST .../[id]/read`, `POST .../mark-all-read`) are unchanged — they remain
the source of truth for the list; Pusher only tells the client "something
changed, go refetch" plus carries the payload for the live toast.

## Frontend

- **`lib/hooks/useNotificationStream.ts`** (replaces
  `useUnreadNotificationCount`) — subscribes to the tenant's private Pusher
  channel on mount (via `pusher-js`, authed through
  `/api/pusher/auth`), listens for a `notification:new` event, and on
  receipt: increments the unread count, prepends the item to any open list,
  and fires a toast (`react-hot-toast`, reusing the existing
  `ToasterProvider`). Keeps a coarse **5-minute** background poll of
  `unread-count` as a fallback only (covers a dropped Pusher connection) —
  not the primary mechanism anymore.
- **Service worker** — `public/notification-sw.js`, minimal: handles
  `push` (calls `showNotification` with the payload) and
  `notificationclick` (focuses/opens the relevant dashboard URL). Registered
  once from the bell component, not a full PWA manifest.
- **Push opt-in** — a toggle inside the notification panel ("Enable device
  notifications"), off by default. On enable: requests browser permission →
  registers the service worker → `pushManager.subscribe()` → posts to
  `push-subscribe`. No prompt on login (matches your answer).
- **`NotificationBell` UX upgrade**:
  - Live toast on new events (via the stream hook), independent of whether
    the panel is open.
  - Document title badge — `(3) Vendora` — via a small effect watching the
    unread count.
  - Panel groups items into **Today / Yesterday / Earlier** sections.
  - Small per-type icon (order vs wholesale) next to each row.
  - **All / Unread** filter tabs at the top of the panel.
  - Everything else from v1 (mark-read on click, mark-all-read, relative
    timestamps, empty state) is kept as-is.

## Security

- Pusher private channels + server-side auth endpoint prevent cross-tenant
  subscription (mirrors the same `tenantSlug` scoping v1 already enforces on
  every notification API route).
- VAPID keys are app-level secrets (env vars), not per-tenant — this is an
  internal admin tool, not a service pushing on behalf of external tenants,
  so app-wide keys are the right scope.
- Pusher app credentials (`PUSHER_SECRET`) stay server-side; only the app key
  and cluster are exposed to the client (Pusher's own client/server split,
  same shape as Stripe's publishable/secret key pattern already used here).

## New environment variables

`PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`,
`NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER`, `VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a `mailto:` contact required by the
Web Push spec). VAPID keys are generated once via `web-push generate-vapid-keys`.

## New dependencies

`pusher` (server trigger), `pusher-js` (client subscribe), `web-push`
(server-side push sending + VAPID signing).

## Testing / verification (manual — no test framework in this repo, per v1)

1. Two admin sessions on the same tenant, one browser each: trigger an order
   → both tabs update within ~1s without a manual refresh, no 45s wait.
2. Cross-tenant: an admin on tenant A never receives tenant B's Pusher
   events — confirmed via the `/api/pusher/auth` scope check rejecting a
   forged subscription attempt to tenant B's channel.
3. Enable push on a device, close the dashboard tab entirely, trigger a
   wholesale request → OS notification appears; clicking it opens the
   dashboard to the right request.
4. Kill the Pusher connection (dev tools offline toggle) — confirm the
   5-minute fallback poll still eventually reflects new events, and the UI
   doesn't break while disconnected.
5. Push to an expired/invalid subscription (simulate via a stale endpoint) —
   confirm the fan-out catches the provider's "gone" response and removes
   that `PushSubscription` doc rather than erroring the whole fan-out.
6. UX: confirm Today/Yesterday/Earlier grouping, type icons, All/Unread
   filter, and tab-title badge all behave correctly with a mix of read and
   unread items across days.
