# Server-side Payment Proof Upload + Orphan Cleanup

## Context

Manual/e-transfer orders and Pantry Club subscriptions ask the customer to
upload a screenshot of their payment as proof. Today (`truly-didas-store`,
[PaymentProofUpload.tsx](../../../../truly-didas-store/src/components/checkout/PaymentProofUpload.tsx))
uploads that screenshot **directly from the browser to Cloudinary**, unsigned,
using a public `cloudName` + `uploadPreset` baked into the frontend bundle.
On success it calls the existing `POST /orders/:id` / `POST /subscriptions/:id`
to save the resulting `secure_url` onto the order/subscription.

Two problems with this:

1. The upload isn't really a backend concern today even though it should be —
   anyone who extracts the cloud name/preset from the bundle can upload
   arbitrary files to this account's Cloudinary.
2. Nothing ever deletes an uploaded image. If the upload to Cloudinary
   succeeds but the follow-up "attach to order" call never completes (the
   customer closes the tab, the request fails and they don't retry), that
   image sits in Cloudinary forever, never linked to anything.

This spec moves the upload server-side and adds cleanup for case (2).
Replacing an *already-attached* screenshot (the "Replace screenshot" button)
is explicitly out of scope — only never-attached uploads are cleaned up.

## Goals

1. The frontend never talks to Cloudinary directly — no cloud name, no
   upload preset, no Cloudinary code of any kind in `truly-didas-store`.
2. An uploaded screenshot that never gets attached to an order or
   subscription is deleted from Cloudinary automatically, without needing a
   customer action or a dedicated cron/scheduler.
3. Existing behavior (preview, retry-on-attach-failure, "Replace
   screenshot") keeps working unchanged from the customer's point of view.

## Non-goals

- Cleaning up a *replaced* screenshot's old image (out of scope per above).
- A dedicated scheduled job / cron infrastructure — vendora has none today
  and this doesn't need to be the feature that introduces it.
- Any change to how the email notification on payment-proof-uploaded works.
- A settings-UI change — the two new secrets ride the existing paste-a-`.env`
  import flow.

## Architecture

```
customer picks file
  -> POST /api/uploads/payment-proof  (multipart, new route)
       - sweeps this tenant's own PendingUpload rows older than 1h first
         (uploader.destroy + delete row, best-effort per row)
       - uploader.upload(file) to Cloudinary (signed, tenant API key/secret)
       - writes PendingUpload { publicId, secureUrl, createdAt }
       - returns { secureUrl, uploadId }
  -> frontend shows preview, calls existing attach endpoint:
     POST /orders/:id | /subscriptions/:id  { paymentProofUrl, uploadId }
       - saves paymentProofUrl on the order/subscription (unchanged)
       - NEW: deletes the PendingUpload row matching uploadId ("claimed")
         (does not touch the Cloudinary asset — it's now owned by the order)
```

The sweep is opportunistic, not scheduled: it runs inline at the start of
every upload request, scoped to the calling tenant only. Given this store's
volume (manual-payment orders, not high throughput), the next upload request
after an abandonment is a bounded enough trigger — an orphan is deleted
within roughly an hour of the *next* upload, not within exactly an hour of
its own creation. That's an acceptable trade for not standing up cron
infrastructure. If upload volume is ever low enough that orphans linger
visibly, a scheduled sweep can call the same cleanup function directly —
the logic is written as a standalone function for that reason.

## Data model additions

New file `lib/models/PendingUpload.ts`, registered in `tenant-db.ts`
alongside the other tenant-scoped models:

```ts
{
  publicId: String,   // Cloudinary public_id, needed for uploader.destroy
  secureUrl: String,
  createdAt: { type: Date, default: Date.now },
}
```

Indexed on `createdAt` (sweep query: `createdAt: { $lt: cutoff }`).

Tenant secrets ([models.ts](../../../lib/platform/models.ts#L41),
`secrets` and `dev.secrets` sub-schemas) gain two fields, encrypted at rest
the same way as `stripeSecretKey`:

```ts
cloudinaryApiKey: { type: String, default: "" },
cloudinaryApiSecret: { type: String, default: "" },
```

`TenantSecrets` type and `getTenantSecrets()` in
[tenants.ts](../../../lib/platform/tenants.ts#L93) gain the same two fields
(decrypted via `maybeDecrypt`, same pattern as every existing secret).

## API additions

### `POST /api/uploads/payment-proof` (new route, storefront-facing)

- Tenant-scoped the same way `/api/orders` is (`requireTenantContext`,
  `withCors`, `OPTIONS` handler for preflight).
- Accepts `multipart/form-data` with a single `file` field.
- Validates: `file.type` starts with `image/`, size ≤ 5MB (same limits the
  frontend already enforces — enforced server-side now, since this is the
  actual trust boundary).
- 503s with a clear message if `cloudinaryApiKey`/`cloudinaryApiSecret`
  aren't configured for the tenant (mirrors how Stripe-not-configured is
  handled elsewhere).
- Runs the sweep (see Architecture) for this tenant before or after the
  upload — ordering doesn't matter functionally; before is simpler (one
  fewer thing to await after responding).
- On success: `{ secureUrl: string, uploadId: string }` (`uploadId` is the
  `PendingUpload` document's `_id`).

### `POST /orders/:id` and `POST /subscriptions/:id` (existing routes)

- Add `uploadId` to the `filterFieldsForCaller` allow-list alongside
  `paymentProofUrl`.
- When `paymentProofUrl` is set and `uploadId` is present: delete the
  `PendingUpload` row with that id (best-effort — log and continue if it's
  already gone, which just means a previous sweep already claimed/removed
  it). This is the "claim" step; no Cloudinary call here.

## Frontend (`truly-didas-store`)

- `src/components/checkout/PaymentProofUpload.tsx`: replace the direct
  `fetch("https://api.cloudinary.com/...")` block with a call to the new
  backend endpoint (multipart POST via the existing `axios` instance in
  `actions.ts`). Drop `CLOUD_NAME`/`UPLOAD_PRESET` constants entirely.
- `src/store/actions.ts`: add `uploadPaymentProof(file: File): Promise<{secureUrl: string; uploadId: string}>`
  posting to `/uploads/payment-proof`. Extend `attachPaymentProof` and
  `attachSubscriptionProof` to accept and forward `uploadId`.
- Remove `VITE_CLOUDINARY_CLOUD_NAME` / `VITE_CLOUDINARY_UPLOAD_PRESET`
  references wherever they appear (confirmed: only in
  `PaymentProofUpload.tsx` today; not in `.env`, not a package dependency).

## Security

- Cloudinary API secret never reaches the browser — upload is fully
  server-side now, closing the gap where anyone could extract the unsigned
  preset from the bundle and upload arbitrary files.
- Upload endpoint is tenant-scoped and CORS-restricted the same as every
  other storefront route (`allowedOrigins`) — no new auth model needed since
  this mirrors `/api/orders`' existing trust level (anonymous storefront
  caller, tenant resolved via header/path).
- File-type/size validation moves server-side (was client-only before).

## New environment variables / tenant config

- `cloudinaryApiKey`, `cloudinaryApiSecret` — new tenant secrets, set via
  the existing `.env`-paste import flow. Add to `SECRET_ALIASES` /
  `SECRET_LABELS` in [env-import.ts](../../../lib/platform/env-import.ts)
  (aliases: `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`), and to the
  `GET` response's `secrets` object and the `SECRET_FIELDS` write allow-list
  in [tenant/route.ts](../../../app/api/platform/tenant/route.ts).

## New dependencies

- `cloudinary` (official Node SDK) added to `vendora/package.json`. The
  existing `next-cloudinary` stays — it's the client-side admin widget for
  product images ([ImageUpload.tsx](../../../components/custom%20ui/ImageUpload.tsx)),
  unrelated to this flow.

## Testing / verification

- vendora: unit-test the sweep function (rows older/younger than cutoff,
  Cloudinary destroy failure doesn't abort the batch), the claim-on-attach
  path (row deleted when `uploadId` matches; no-op when it doesn't), and the
  encrypt/decrypt round-trip for the two new secret fields.
- Manual end-to-end: upload a screenshot → confirm a `PendingUpload` row
  exists in Mongo and the asset exists in Cloudinary → attach it to an order
  → confirm the row is gone and the order has `paymentProofUrl` → repeat but
  abandon before attaching → trigger a second unrelated upload an hour+
  later → confirm the abandoned asset is gone from both Mongo and Cloudinary.
