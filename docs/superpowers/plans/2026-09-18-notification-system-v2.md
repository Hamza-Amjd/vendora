# Notification System v2 (Realtime + Device Push) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the existing admin notification bell from 45s polling to instant realtime updates (Pusher) plus opt-in OS-level device push (Web Push), and upgrade the panel UX (live toast, tab-title badge, Today/Yesterday/Earlier grouping, per-type icons, All/Unread filter).

**Architecture:** `createNotification()` (already the single write path into the platform-DB `Notification` collection) fans out to two channels after the write: an awaited, best-effort Pusher `trigger()` on a private tenant-scoped channel (instant update to any open tab), and a fire-and-forget Web Push send to every device an admin has opted in on for that tenant (works even with the dashboard closed). A single `NotificationStreamProvider`, mounted once in the dashboard layout, owns the one Pusher subscription and fallback poll; both `NotificationBell` mount points (desktop sidebar, mobile top bar) read from it via context so events/toasts never fire twice.

**Tech Stack:** Next.js 16.3.1 (App Router, Node runtime route handlers), Mongoose 8, `pusher` (server) + `pusher-js` (client) for realtime, `web-push` for Web Push, React 19 context, `react-hot-toast` (existing), Radix `Popover` (existing), `lucide-react` (existing), `date-fns` (existing).

**Spec:** `docs/superpowers/specs/2026-09-18-notification-system-v2-design.md`

## Global Constraints

- Deployment target is Vercel (serverless, confirmed via `.vercel/`) — no code may assume a persistent in-process connection survives between requests. Realtime is delegated entirely to Pusher; nothing here opens raw WebSockets or SSE from a route handler.
- **No test framework exists in this repo** (no jest/vitest/pytest, no `test` script). Every task substitutes a TypeScript typecheck (`./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json` from the repo root) plus a concrete manual verification step for the usual "write failing test / make it pass" cycle. Do not invent a test framework.
- `Notification` and the new `PushSubscription` collection both live in the **platform DB**, registered through `platformModels()` in `lib/platform/models.ts`, scoped by a `tenantSlug` field — never a per-tenant DB model. This mirrors why `Notification` already lives there (it needs to reference `AdminUser`, which is platform-DB-only).
- Nothing added here may add latency to the four existing trigger call sites (`app/api/webhooks/route.ts`, `app/api/orders/manual/route.ts`, `app/api/wholesale/route.ts`, `app/api/wholesale/[requestId]/route.ts`) beyond one fast, awaited Pusher `trigger()` call. Web Push fan-out to (potentially many) subscriptions must be fire-and-forget, never awaited on the request path.
- All new API routes use `export const runtime = "nodejs"` and `export const dynamic = "force-dynamic"`, matching every existing route under `app/api/notifications/` and `app/api/platform/`.
- Auth on every new admin-facing route is `requireAdmin` from `lib/api-auth.ts` plus `resolveNotificationScope` from `lib/notifications.ts` (already built in v1) for tenant scoping — do not reinvent scope resolution.
- New environment variables are documented in `.env.example` following its existing "platform-wide only" convention (see the file's own header comment) — never add a per-tenant env var.
- Reuse existing UI primitives only: `components/ui/popover.tsx`, `components/ui/button.tsx`, `lib/ToasterProvider.tsx` (already mounted in `app/(dashboard)/layout.tsx`), `lucide-react`, `date-fns`, `clsx`. Do not add a new UI kit or toast library.
- Mirror the existing context-provider pattern in `components/providers/StoreConfigProvider.tsx` (`createContext` + a `"use client"` provider component taking props/children + an exported `useX()` hook) for the new `NotificationStreamProvider`.

---

### Task 1: Dependencies and environment variables

**Files:**
- Modify: `package.json`
- Modify: `.env.example`

**Interfaces:**
- Produces: `pusher`, `pusher-js`, `web-push` importable in later tasks; `@types/web-push` available so `import webpush from "web-push"` typechecks.

- [ ] **Step 1: Install the three runtime packages plus web-push's community types**

Run from the repo root:

```bash
npm install pusher pusher-js web-push
npm install -D @types/web-push
```

- [ ] **Step 2: Verify they landed in `package.json`**

Open `package.json` and confirm `"pusher"`, `"pusher-js"`, `"web-push"` are under `"dependencies"` and `"@types/web-push"` is under `"devDependencies"`.

- [ ] **Step 3: Document the new environment variables**

Append to the end of `.env.example` (after the existing `TENANT_CACHE_TTL_MS` line):

```bash

# ---------------------------------------------------------------------------
# Notification delivery (realtime + device push). Platform-wide, like
# everything else in this file — one Pusher app and one VAPID key pair serve
# every tenant; per-notification tenant scoping happens in application code.
# ---------------------------------------------------------------------------

# Pusher Channels app credentials (pusher.com, free tier). Used for instant
# in-app notification delivery to open dashboard tabs.
PUSHER_APP_ID=
PUSHER_KEY=
PUSHER_SECRET=
PUSHER_CLUSTER=
# Same key/cluster, exposed to the browser bundle (Pusher's own public/secret
# split - the app key alone cannot trigger events, only subscribe).
NEXT_PUBLIC_PUSHER_KEY=
NEXT_PUBLIC_PUSHER_CLUSTER=

# Web Push VAPID key pair. Generate once with:
#   npx web-push generate-vapid-keys
# VAPID_SUBJECT must be a mailto: contact per the Web Push spec.
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@example.com
```

- [ ] **Step 4: Add the same (empty) keys to `.env.local` so `npm run dev` doesn't warn about undefined env access later**

Open `.env.local` and append the same block from Step 3 (values can stay empty until Task 15, where real values are generated).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json .env.example .env.local
git commit -m "chore: add pusher and web-push dependencies for notification v2"
```

---

### Task 2: `PushSubscription` schema

**Files:**
- Modify: `lib/platform/models.ts`

**Interfaces:**
- Consumes: existing `mongoose`, `useDatabase` import, existing `platformModels()` function (currently returns `{ Tenant, AdminUser, LoginAttempt, Notification }`).
- Produces: `platformModels()` now also returns `PushSubscription` (a Mongoose model). Exported type `PushSubscriptionDoc`.

- [ ] **Step 1: Add the schema**

In `lib/platform/models.ts`, add this after `notificationSchema` (and its `notificationSchema.index(...)` line) and before the `export type TenantDoc = ...` line:

```ts
const pushSubscriptionSchema = new mongoose.Schema({
  // Same scope guard as Notification - PushSubscription lives in the
  // platform DB because it references AdminUser, which is platform-only.
  tenantSlug: { type: String, required: true, lowercase: true, trim: true, index: true },
  adminUserId: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", required: true },

  // The browser's push endpoint URL - unique per browser/device, so
  // resubscribing from the same one upserts instead of duplicating.
  endpoint: { type: String, required: true, unique: true },
  keys: {
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
  },

  // Informational only - shown in a future "manage devices" list.
  userAgent: { type: String, default: "" },

  createdAt: { type: Date, default: Date.now },
});

pushSubscriptionSchema.index({ tenantSlug: 1 });
```

- [ ] **Step 2: Export its type and register it**

Add next to the existing `export type NotificationDoc = ...` line:

```ts
export type PushSubscriptionDoc = mongoose.InferSchemaType<typeof pushSubscriptionSchema> & {
  _id: mongoose.Types.ObjectId;
};
```

Update `platformModels()` to also return it:

```ts
export async function platformModels() {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const db = await useDatabase(PLATFORM_DB_NAME);
  return {
    Tenant: db.models.Tenant || db.model("Tenant", tenantSchema),
    AdminUser: db.models.AdminUser || db.model("AdminUser", adminUserSchema),
    LoginAttempt: db.models.LoginAttempt || db.model("LoginAttempt", loginAttemptSchema),
    Notification: db.models.Notification || db.model("Notification", notificationSchema),
    PushSubscription:
      db.models.PushSubscription || db.model("PushSubscription", pushSubscriptionSchema),
  };
}
```

- [ ] **Step 3: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add lib/platform/models.ts
git commit -m "feat: add PushSubscription schema to platform models"
```

---

### Task 3: Pusher channel-name helper and server trigger helper

**Files:**
- Create: `lib/pusher/channel.ts`
- Create: `lib/pusher/server.ts`

**Interfaces:**
- Consumes: `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` env vars (Task 1).
- Produces: `tenantNotificationChannel(tenantSlug: string): string` (in `lib/pusher/channel.ts` — a zero-dependency pure function, safe to import from both server and client code); `getPusherServer(): Pusher`, `publishNotificationEvent(tenantSlug: string, payload: unknown): Promise<void>` (in `lib/pusher/server.ts`). Used by Task 4 (auth route), Task 6 (`createNotification`), and Task 11 (client hook).

**Why two files:** `lib/pusher/server.ts` imports the `pusher` npm package (server SDK, Node-only). If the channel-name string lived there too, the client hook in Task 11 would either have to duplicate the string (drift risk — a rename in one place silently breaks the other) or import from `lib/pusher/server.ts` and pull the server SDK into the browser bundle. Keeping the pure string-building function in its own zero-import file lets both sides import the same source of truth safely.

- [ ] **Step 1: Write the channel-name helper**

```ts
// lib/pusher/channel.ts

/** Pure string builder, safe to import from both server and client code -
 *  no env vars, no SDK import. The single source of truth for this name;
 *  never hardcode the string elsewhere. */
export function tenantNotificationChannel(tenantSlug: string): string {
  return `private-tenant-${tenantSlug}-notifications`;
}
```

- [ ] **Step 2: Write the server trigger helper**

```ts
// lib/pusher/server.ts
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
```

- [ ] **Step 3: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add lib/pusher/channel.ts lib/pusher/server.ts
git commit -m "feat: add Pusher server trigger helper"
```

---

### Task 4: Pusher private-channel auth route

**Files:**
- Create: `app/api/pusher/auth/route.ts`

**Interfaces:**
- Consumes: `requireAdmin` (`lib/api-auth.ts`), `resolveNotificationScope` (`lib/notifications.ts`, built in v1), `getPusherServer` (`lib/pusher/server.ts`, Task 3), `tenantNotificationChannel` (`lib/pusher/channel.ts`, Task 3).
- Produces: `POST /api/pusher/auth` — the endpoint `pusher-js` (Task 9) is configured to call automatically when subscribing to a private channel.

- [ ] **Step 1: Write the route**

```ts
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
```

- [ ] **Step 2: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add app/api/pusher/auth/route.ts
git commit -m "feat: add Pusher private channel auth endpoint"
```

---

### Task 5: Web Push sender

**Files:**
- Create: `lib/push.ts`

**Interfaces:**
- Consumes: `VAPID_SUBJECT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` env vars (Task 1); `platformModels()` (Task 2, for the `PushSubscription` model).
- Produces: `sendPushToTenant(tenantSlug: string, payload: { title: string; message: string; link: string }): Promise<void>` — called fire-and-forget from Task 6.

- [ ] **Step 1: Write the helper**

```ts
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
 * into push on. Never awaited by a caller on a request path (see Task 6) -
 * this can be a loop of several external HTTP calls. A subscription the
 * push service reports as gone (404/410) is deleted here so dead
 * subscriptions don't accumulate; anything else is just logged, matching
 * the no-retry-queue decision in the spec.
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
```

- [ ] **Step 2: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors. (If `web-push`'s bundled types don't match `@types/web-push`'s shape and you see a duplicate/incompatible type error, remove the `@types/web-push` devDependency added in Task 1 — newer `web-push` versions ship their own types.)

- [ ] **Step 3: Commit**

```bash
git add lib/push.ts
git commit -m "feat: add Web Push fan-out helper"
```

---

### Task 6: Wire the fan-out into `createNotification`

**Files:**
- Modify: `lib/notifications.ts`

**Interfaces:**
- Consumes: `publishNotificationEvent` (Task 3), `sendPushToTenant` (Task 5).
- Produces: no signature change to `createNotification` or `resolveNotificationScope` — all four v1 trigger call sites keep working unmodified.

- [ ] **Step 1: Add the imports**

At the top of `lib/notifications.ts`, add:

```ts
import { publishNotificationEvent } from "./pusher/server";
import { sendPushToTenant } from "./push";
```

- [ ] **Step 2: Extend `createNotification`**

Replace the body of `createNotification` (the `try { ... } catch (err) { ... }` block) with:

```ts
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
```

- [ ] **Step 3: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 4: Manual verification**

Temporarily add a `console.log("createNotification called", input.type)` at the top of the function, run `npm run dev`, submit a wholesale request from the storefront API (or use `curl` against `POST /api/wholesale` with a minimal body against a seeded tenant), and confirm the terminal logs both the notification creation and no unhandled exceptions even with Pusher/VAPID env vars still empty (Task 1 left them blank) — `publishNotificationEvent` and `sendPushToTenant` must fail silently (logged, not thrown) at this point since credentials aren't configured yet. Remove the temporary `console.log` afterward.

- [ ] **Step 5: Commit**

```bash
git add lib/notifications.ts
git commit -m "feat: fan out createNotification to Pusher and Web Push"
```

---

### Task 7: Push subscription API routes

**Files:**
- Create: `app/api/notifications/vapid-public-key/route.ts`
- Create: `app/api/notifications/push-subscribe/route.ts`
- Create: `app/api/notifications/push-unsubscribe/route.ts`

**Interfaces:**
- Consumes: `requireAdmin`, `resolveNotificationScope` (`lib/notifications.ts`), `platformModels()` (`lib/platform/models.ts`).
- Produces: `GET /api/notifications/vapid-public-key` → `{ publicKey: string }`; `POST /api/notifications/push-subscribe` (body: `PushSubscriptionJSON` from the browser) → `{ message: string }`; `POST /api/notifications/push-unsubscribe` (body: `{ endpoint: string }`) → `{ message: string }`. Consumed by Task 12 (`usePushSubscription`).

- [ ] **Step 1: VAPID public key endpoint**

```ts
// app/api/notifications/vapid-public-key/route.ts
import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  return NextResponse.json({ publicKey: process.env.VAPID_PUBLIC_KEY || "" });
}
```

- [ ] **Step 2: Subscribe endpoint**

```ts
// app/api/notifications/push-subscribe/route.ts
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
```

- [ ] **Step 3: Unsubscribe endpoint**

```ts
// app/api/notifications/push-unsubscribe/route.ts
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
```

- [ ] **Step 4: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add app/api/notifications/vapid-public-key app/api/notifications/push-subscribe app/api/notifications/push-unsubscribe
git commit -m "feat: add push subscription API routes"
```

---

### Task 8: Notification service worker

**Files:**
- Create: `public/notification-sw.js`

**Interfaces:**
- Produces: a service worker script served at `/notification-sw.js` (Next.js serves everything under `public/` at the site root automatically — no route/config needed). Registered by Task 12 (`usePushSubscription`).

- [ ] **Step 1: Write the service worker**

```js
// Minimal service worker: push delivery + click-to-open only. Not a full
// PWA (no offline cache, no manifest) - see the v2 design spec's non-goals.

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Vendora", message: event.data ? event.data.text() : "" };
  }

  const title = data.title || "Vendora";
  const options = {
    body: data.message || "",
    icon: "/vendora-icon.png",
    data: { link: data.link || "/" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data && event.notification.data.link ? event.notification.data.link : "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(link) && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(link);
      }
    })
  );
});
```

- [ ] **Step 2: Manual verification**

Run `npm run dev`, visit `http://localhost:3000/notification-sw.js` directly in the browser — confirm it serves the raw JS file (not a 404 or an HTML page).

- [ ] **Step 3: Commit**

```bash
git add public/notification-sw.js
git commit -m "feat: add push notification service worker"
```

---

### Task 9: Pusher client singleton

**Files:**
- Create: `lib/pusher/client.ts`

**Interfaces:**
- Consumes: `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` env vars (Task 1).
- Produces: `getPusherClient(): PusherClient` — used by Task 11 (`useNotificationStream`).

- [ ] **Step 1: Write the singleton**

```ts
"use client";

import PusherClient from "pusher-js";

let client: PusherClient | null = null;

/** One socket per browser tab, reused across every hook call in that tab. */
export function getPusherClient(): PusherClient {
  if (!client) {
    client = new PusherClient(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
      authEndpoint: "/api/pusher/auth",
    });
  }
  return client;
}
```

- [ ] **Step 2: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/pusher/client.ts
git commit -m "feat: add Pusher client singleton"
```

---

### Task 10: Notification type and day-grouping helper

**Files:**
- Create: `lib/notification-grouping.ts`

**Interfaces:**
- Produces: `export type NotificationItem = { id: string; type: "order.created" | "wholesale.created" | "wholesale.status_changed"; title: string; message: string; link: string; createdAt: string; read: boolean }`, `export type NotificationGroup = { label: "Today" | "Yesterday" | "Earlier"; items: NotificationItem[] }`, `export function groupNotificationsByDay(items: NotificationItem[]): NotificationGroup[]`. Consumed by Task 11 (`useNotificationStream`), Task 13 (`NotificationStreamProvider`), and Task 14 (`NotificationBell`) — this is the single canonical definition of `NotificationItem`, do not redeclare it elsewhere.

- [ ] **Step 1: Write the type and grouping function**

```ts
export type NotificationItem = {
  id: string;
  type: "order.created" | "wholesale.created" | "wholesale.status_changed";
  title: string;
  message: string;
  link: string;
  createdAt: string;
  read: boolean;
};

export type NotificationGroup = {
  label: "Today" | "Yesterday" | "Earlier";
  items: NotificationItem[];
};

/** Buckets notifications into Today/Yesterday/Earlier for the panel list,
 *  omitting empty buckets. Matches the day-grouping pattern used by most
 *  notification inboxes (GitHub, Linear) instead of one flat list. */
export function groupNotificationsByDay(items: NotificationItem[]): NotificationGroup[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);

  const buckets: Record<NotificationGroup["label"], NotificationItem[]> = {
    Today: [],
    Yesterday: [],
    Earlier: [],
  };

  for (const item of items) {
    const created = new Date(item.createdAt);
    if (created >= startOfToday) buckets.Today.push(item);
    else if (created >= startOfYesterday) buckets.Yesterday.push(item);
    else buckets.Earlier.push(item);
  }

  return (["Today", "Yesterday", "Earlier"] as const)
    .filter((label) => buckets[label].length > 0)
    .map((label) => ({ label, items: buckets[label] }));
}
```

- [ ] **Step 2: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 3: Manual verification**

In a scratch file or the browser devtools console (after Task 14 ships the UI), confirm items created "just now" land in "Today", and there's no crash on an empty `items` array (`groupNotificationsByDay([])` must return `[]`).

- [ ] **Step 4: Commit**

```bash
git add lib/notification-grouping.ts
git commit -m "feat: add notification type and day-grouping helper"
```

---

### Task 11: `useNotificationStream` hook

**Files:**
- Create: `lib/hooks/useNotificationStream.ts`
- Delete: `lib/hooks/useUnreadNotificationCount.ts` (superseded — nothing else imports it after Task 14 rewrites `NotificationBell`)

**Interfaces:**
- Consumes: `getPusherClient` (Task 9), `tenantNotificationChannel` (`lib/pusher/channel.ts`, Task 3 — the same pure function the server uses to build the channel name, so the client can never drift from it), `NotificationItem` (Task 10).
- Produces: `useNotificationStream(tenantSlug: string | null): { count: number; lastEvent: NotificationItem | null; refresh: () => void }`. Consumed by Task 13 (`NotificationStreamProvider`) — this hook itself is not used directly by `NotificationBell`.

- [ ] **Step 1: Write the hook**

```ts
"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

import { getPusherClient } from "@/lib/pusher/client";
import { tenantNotificationChannel } from "@/lib/pusher/channel";
import type { NotificationItem } from "@/lib/notification-grouping";

// Realtime (Pusher) is the primary path; this is only a safety net for a
// dropped/failed Pusher connection, so it can be slow.
const FALLBACK_POLL_MS = 5 * 60 * 1000;

export function useNotificationStream(tenantSlug: string | null) {
  const [count, setCount] = useState(0);
  const [lastEvent, setLastEvent] = useState<NotificationItem | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/unread-count");
      if (!res.ok) return;
      const data = await res.json();
      setCount(data.count ?? 0);
    } catch {
      // Silent - next poll/event retries.
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, FALLBACK_POLL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  useEffect(() => {
    if (!tenantSlug) return;

    const pusher = getPusherClient();
    const channelName = tenantNotificationChannel(tenantSlug);
    const channel = pusher.subscribe(channelName);

    const handleNewNotification = (data: NotificationItem) => {
      setLastEvent(data);
      setCount((current) => current + 1);
      toast(data.title, { icon: "🔔" });
    };

    channel.bind("notification:new", handleNewNotification);

    return () => {
      channel.unbind("notification:new", handleNewNotification);
      pusher.unsubscribe(channelName);
    };
  }, [tenantSlug]);

  return { count, lastEvent, refresh };
}
```

- [ ] **Step 2: Remove the superseded hook**

```bash
rm lib/hooks/useUnreadNotificationCount.ts
```

- [ ] **Step 3: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors (this will show an error until Task 13/14 stop importing the deleted hook — if you're executing tasks strictly in order, ignore an error here that specifically points at `NotificationBell.tsx`'s old import; it's resolved by Task 14).

- [ ] **Step 4: Commit**

```bash
git add lib/hooks/useNotificationStream.ts
git rm lib/hooks/useUnreadNotificationCount.ts
git commit -m "feat: add useNotificationStream, remove superseded polling hook"
```

---

### Task 12: `usePushSubscription` hook

**Files:**
- Create: `lib/hooks/usePushSubscription.ts`

**Interfaces:**
- Consumes: `GET /api/notifications/vapid-public-key`, `POST /api/notifications/push-subscribe`, `POST /api/notifications/push-unsubscribe` (Task 7), `/notification-sw.js` (Task 8).
- Produces: `usePushSubscription(): { supported: boolean; enabled: boolean; loading: boolean; enable: () => Promise<void>; disable: () => Promise<void> }`. Consumed by Task 14 (`NotificationBell`).

- [ ] **Step 1: Write the hook**

```ts
"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

const SW_PATH = "/notification-sw.js";

export function usePushSubscription() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window);
  }, []);

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker
      .getRegistration(SW_PATH)
      .then(async (registration) => {
        const subscription = await registration?.pushManager.getSubscription();
        setEnabled(!!subscription);
      })
      .catch(() => setEnabled(false));
  }, [supported]);

  const enable = useCallback(async () => {
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("Notification permission was not granted");
        return;
      }

      const registration = await navigator.serviceWorker.register(SW_PATH);
      const keyRes = await fetch("/api/notifications/vapid-public-key");
      const { publicKey } = await keyRes.json();
      if (!publicKey) {
        toast.error("Push notifications are not configured for this server");
        return;
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const res = await fetch("/api/notifications/push-subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!res.ok) throw new Error("Failed to save subscription");

      setEnabled(true);
      toast.success("Device notifications enabled");
    } catch (err) {
      console.error("Failed to enable push notifications:", err);
      toast.error("Could not enable device notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setLoading(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration(SW_PATH);
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/notifications/push-unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      setEnabled(false);
    } catch (err) {
      console.error("Failed to disable push notifications:", err);
      toast.error("Could not disable device notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  return { supported, enabled, loading, enable, disable };
}
```

- [ ] **Step 2: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/hooks/usePushSubscription.ts
git commit -m "feat: add usePushSubscription hook"
```

---

### Task 13: `NotificationStreamProvider`

**Files:**
- Create: `components/providers/NotificationStreamProvider.tsx`
- Modify: `app/(dashboard)/layout.tsx`

**Interfaces:**
- Consumes: `useNotificationStream` (Task 11), `NotificationItem` (Task 10). Mirrors the existing pattern in `components/providers/StoreConfigProvider.tsx`.
- Produces: `<NotificationStreamProvider tenantSlug={...}>` and `export function useNotificationStreamContext(): { count: number; lastEvent: NotificationItem | null; refresh: () => void }`. Consumed by Task 14 (`NotificationBell`) — this is why the bell no longer needs a `tenantSlug` prop threaded through `Sidebar`/`NavPanel`/`TopBar`: both bell mount points read the *same* single subscription from context, so a live event only triggers one toast, one title update, one count bump — not two.

- [ ] **Step 1: Write the provider**

```tsx
"use client";

import { createContext, useContext, useEffect } from "react";

import { useNotificationStream } from "@/lib/hooks/useNotificationStream";
import type { NotificationItem } from "@/lib/notification-grouping";

type NotificationStreamValue = {
  count: number;
  lastEvent: NotificationItem | null;
  refresh: () => void;
};

const NotificationStreamContext = createContext<NotificationStreamValue>({
  count: 0,
  lastEvent: null,
  refresh: () => {},
});

/**
 * Mounted once per dashboard layout, above both places NotificationBell
 * renders (desktop sidebar + mobile top bar) - this is what makes a single
 * live event produce exactly one toast and one badge update instead of one
 * per mounted bell.
 */
export function NotificationStreamProvider({
  tenantSlug,
  children,
}: {
  tenantSlug?: string;
  children: React.ReactNode;
}) {
  const stream = useNotificationStream(tenantSlug || null);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const baseTitle = document.title.replace(/^\(\d+\+?\)\s/, "");
    document.title = stream.count > 0 ? `(${stream.count > 99 ? "99+" : stream.count}) ${baseTitle}` : baseTitle;
  }, [stream.count]);

  return (
    <NotificationStreamContext.Provider value={stream}>{children}</NotificationStreamContext.Provider>
  );
}

export function useNotificationStreamContext() {
  return useContext(NotificationStreamContext);
}
```

- [ ] **Step 2: Wire it into the dashboard layout**

In `app/(dashboard)/layout.tsx`, add the import:

```ts
import { NotificationStreamProvider } from "@/components/providers/NotificationStreamProvider";
```

Wrap the block that contains both `Sidebar` and `TopBar` (currently `<div className="relative z-10 flex min-h-screen p-2 md:p-3">...</div>`) with the provider, passing the same tenant slug already computed for `Sidebar`/`TopBar`:

```tsx
<NotificationStreamProvider tenantSlug={session?.tenant?.slug}>
  <div className="relative z-10 flex min-h-screen p-2 md:p-3">
    <Sidebar
      storeName={session?.tenant?.name}
      logoUrl={session?.tenant?.branding?.logoUrl || undefined}
      environment={environment}
      isSuperadmin={session?.isSuperadmin}
      currentStoreSlug={session?.tenant?.slug}
    />
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <TopBar
        storeName={session?.tenant?.name}
        logoUrl={session?.tenant?.branding?.logoUrl || undefined}
        environment={environment}
        isSuperadmin={session?.isSuperadmin}
        currentStoreSlug={session?.tenant?.slug}
      />
      <main className="flex-1 overflow-y-auto px-1 pb-1 md:px-2 md:pb-2 lg:px-3">
        <StoreConfigProvider
          region={storeConfig.region}
          productFields={session?.tenant?.productFields ?? []}
        >
          {children}
        </StoreConfigProvider>
      </main>
    </div>
  </div>
</NotificationStreamProvider>
```

(Only the wrapping `<NotificationStreamProvider>` tag is new — `Sidebar`, `TopBar`, `main`, and `StoreConfigProvider` keep their existing props unchanged.)

- [ ] **Step 3: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add components/providers/NotificationStreamProvider.tsx "app/(dashboard)/layout.tsx"
git commit -m "feat: add NotificationStreamProvider to dashboard layout"
```

---

### Task 14: Rewrite `NotificationBell`

**Files:**
- Modify: `components/layout/NotificationBell.tsx`

**Interfaces:**
- Consumes: `useNotificationStreamContext` (Task 13), `usePushSubscription` (Task 12), `NotificationItem`/`groupNotificationsByDay` (Task 10). No prop changes — still rendered as bare `<NotificationBell />` from `NavPanel.tsx` and `TopBar.tsx` (no changes needed to either file; they already render it from v1).
- Produces: the same default export shape as v1 (`export default function NotificationBell()`), so nothing importing it needs to change.

- [ ] **Step 1: Replace the file contents**

```tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Package, ClipboardList, RefreshCw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import toast from "react-hot-toast";
import clsx from "clsx";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useNotificationStreamContext } from "@/components/providers/NotificationStreamProvider";
import { usePushSubscription } from "@/lib/hooks/usePushSubscription";
import { groupNotificationsByDay, type NotificationItem } from "@/lib/notification-grouping";

const TYPE_ICON: Record<NotificationItem["type"], typeof Package> = {
  "order.created": Package,
  "wholesale.created": ClipboardList,
  "wholesale.status_changed": RefreshCw,
};

type Filter = "all" | "unread";

export default function NotificationBell() {
  const { count, lastEvent, refresh } = useNotificationStreamContext();
  const push = usePushSubscription();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications?limit=20");
      if (!res.ok) throw new Error("Failed to load notifications");
      const data = await res.json();
      setItems(data.notifications ?? []);
    } catch {
      toast.error("Could not load notifications");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) loadNotifications();
  };

  // A live Pusher event arrives while the panel may or may not be open -
  // prepend it to the already-fetched list so it shows up without a refetch.
  useEffect(() => {
    if (!lastEvent) return;
    setItems((prev) => (prev.some((item) => item.id === lastEvent.id) ? prev : [lastEvent, ...prev]));
  }, [lastEvent]);

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
    refresh();
    try {
      const res = await fetch(`/api/notifications/${id}/read`, { method: "POST" });
      if (!res.ok) throw new Error();
    } catch {
      toast.error("Could not mark as read");
    }
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    refresh();
    try {
      const res = await fetch("/api/notifications/mark-all-read", { method: "POST" });
      if (!res.ok) throw new Error();
    } catch {
      toast.error("Could not mark all as read");
    }
  };

  const visibleItems = filter === "unread" ? items.filter((item) => !item.read) : items;
  const groups = groupNotificationsByDay(visibleItems);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={count > 0 ? `Notifications (${count} unread)` : "Notifications"}
        >
          <Bell className="h-4 w-4" />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground">
              {count > 9 ? "9+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-semibold text-foreground">Notifications</span>
          {items.some((item) => !item.read) && (
            <button
              type="button"
              onClick={markAllRead}
              className="text-xs font-medium text-primary hover:underline"
            >
              Mark all read
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 border-b border-border px-3 py-2">
          {(["all", "unread"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={clsx(
                "rounded-full px-2.5 py-1 text-xs font-medium capitalize transition-colors",
                filter === value
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent/50"
              )}
            >
              {value}
            </button>
          ))}
        </div>

        <div className="max-h-[65vh] overflow-y-auto">
          {loading ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">Loading...</p>
          ) : groups.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              {filter === "unread" ? "No unread notifications" : "You're all caught up"}
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.label}>
                <p className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/80">
                  {group.label}
                </p>
                <ul className="divide-y divide-border">
                  {group.items.map((item) => {
                    const Icon = TYPE_ICON[item.type] ?? Bell;
                    return (
                      <li key={item.id}>
                        <Link
                          href={item.link}
                          onClick={() => {
                            setOpen(false);
                            if (!item.read) markRead(item.id);
                          }}
                          className={clsx(
                            "block px-4 py-3 text-sm transition-colors hover:bg-accent",
                            !item.read && "bg-accent/40"
                          )}
                        >
                          <div className="flex items-start gap-2.5">
                            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium text-foreground">{item.title}</p>
                              <p className="line-clamp-2 text-muted-foreground">{item.message}</p>
                              <p className="mt-1 text-xs text-muted-foreground/70">
                                {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                              </p>
                            </div>
                            {!item.read && (
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                            )}
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        {push.supported && (
          <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
            <span className="text-xs text-muted-foreground">Device notifications</span>
            <button
              type="button"
              disabled={push.loading}
              onClick={() => (push.enabled ? push.disable() : push.enable())}
              className={clsx(
                "text-xs font-medium disabled:opacity-60",
                push.enabled ? "text-muted-foreground hover:text-destructive" : "text-primary hover:underline"
              )}
            >
              {push.enabled ? "Turn off" : "Enable"}
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json`
Expected: no errors.

- [ ] **Step 3: Manual verification**

Run `npm run dev`, sign in as an admin, open the bell — confirm the All/Unread tabs, empty state, and (once there's data) Today/Yesterday/Earlier grouping and per-type icons render without errors. Toggle "Enable" under Device notifications — confirm the browser's native permission prompt appears (accept it), and check the Network tab for a successful `POST /api/notifications/push-subscribe`.

- [ ] **Step 4: Commit**

```bash
git add components/layout/NotificationBell.tsx
git commit -m "feat: rewrite NotificationBell with realtime stream, grouping, and push toggle"
```

---

### Task 15: End-to-end setup and verification

**Files:** none (configuration + manual verification only)

- [ ] **Step 1: Create a Pusher app**

At pusher.com, create a free "Channels" app. Copy its `app_id`, `key`, `secret`, and `cluster` into `.env.local`'s `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`, and mirror `key`/`cluster` into `NEXT_PUBLIC_PUSHER_KEY`/`NEXT_PUBLIC_PUSHER_CLUSTER`.

- [ ] **Step 2: Generate VAPID keys**

```bash
npx web-push generate-vapid-keys
```

Put the printed public/private keys into `.env.local`'s `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`, and set `VAPID_SUBJECT` to a real `mailto:` address.

- [ ] **Step 3: Full typecheck and build**

```bash
./node_modules/.bin/tsc.exe --noEmit -p tsconfig.json
npm run build
```

Expected: both succeed with no errors, and the build's route list includes `/api/pusher/auth`, `/api/notifications/vapid-public-key`, `/api/notifications/push-subscribe`, `/api/notifications/push-unsubscribe` alongside the v1 notification routes.

- [ ] **Step 4: Instant in-tab update**

Run `npm run dev`. Open the dashboard in two browser sessions signed in as admins on the same tenant (e.g. one normal window, one incognito). Trigger a wholesale request (`POST /api/wholesale` against that tenant, or submit one from the storefront). Confirm: both sessions' bell badges update within about a second, a toast appears in each, and the browser tab title shows `(1) ...` — no manual refresh, no 45s wait.

- [ ] **Step 5: Cross-tenant isolation still holds**

Repeat with a second tenant's admin session open at the same time. Confirm the second tenant's bell does **not** update when the first tenant's event fires (the Pusher auth check from Task 4 should reject any attempt to subscribe to a foreign tenant's channel — check the browser console for a 403 if you force it by editing the channel name in devtools).

- [ ] **Step 6: Device push with the tab closed**

In one session, enable "Device notifications" from the bell panel. Fully close that browser tab (not just navigate away). Trigger another order or wholesale event for that tenant. Confirm an OS-level notification appears; clicking it opens (or focuses) the dashboard at the notification's link.

- [ ] **Step 7: Fallback poll**

With a session's dashboard open, use devtools to go offline (or block `*.pusher.com` in the Network tab) to simulate a dropped Pusher connection. Trigger an event from another session. Confirm the badge does **not** update instantly (expected, since realtime is down) but does update within the 5-minute fallback poll once back online — this is the safety net from Task 11, not a bug.

- [ ] **Step 8: Expired subscription cleanup**

Optional/best-effort check: manually insert a `PushSubscription` document with a garbage `endpoint` directly in Mongo, trigger a notification for that tenant, and confirm (via server logs) that `sendPushToTenant` catches the failed send and removes that document rather than crashing the fan-out for the other, valid subscriptions.

- [ ] **Step 9: Final commit**

If Steps 1–2 modified `.env.local` only (no code), nothing to commit there (`.env.local` should already be gitignored — confirm with `git status` that it doesn't appear as a trackable change). If any fixes were needed during verification, commit them individually with descriptive messages as in the earlier tasks.
