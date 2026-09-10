# Multi-tenant admin

One deployment serves every client store. A store is selected by *who signs in*,
never by a dropdown, and by the *URL path* for storefront API calls.

## Layout

| Piece | Where |
|---|---|
| Shared Mongo connection (one pool) | `lib/platform/connection.ts` |
| Tenant registry + admin logins | `lib/platform/models.ts` |
| Tenant lookup, cached 60s | `lib/platform/tenants.ts` |
| Secret encryption (AES-256-GCM) | `lib/platform/crypto.ts` |
| Password hashing (scrypt) | `lib/platform/password.ts` |
| Login + lockout against Mongo | `lib/platform/auth.ts` |
| Per-tenant model binding | `lib/tenant-db.ts` |
| Request -> tenant resolution, CORS | `lib/tenant-context.ts` |
| `/api/t/<slug>/*` rewrite | `proxy.ts` |

## Databases

Each store keeps the database it already has. Names are inconsistent
(`khati-ghee-admin`, `buyzaar_Admin`, `marwas-collection`), so the mapping is an
explicit `dbName` field on the tenant, never derived from the slug.

`useDb()` shares the single connection pool - it does not open a connection per
store.

A `platform` database holds `tenants`, `adminusers` and `loginattempts`. No store
data lives there.

## URLs

Storefronts call:

```
https://<admin-host>/api/t/<slug>/products
https://<admin-host>/api/t/<slug>/orders
```

The storefront only changes one env var, because it routes everything through a
single axios baseURL:

```
VITE_API_URL=https://<admin-host>/api/t/<slug>
```

`proxy.ts` rewrites `/api/t/<slug>/rest` to `/api/rest` and forwards the slug as
an `x-tenant` header, so no route file had to move. The proxy only *parses* the
slug; resolving it needs the database, which must not run in the proxy.

The admin UI keeps calling plain `/api/...` and gets its tenant from the signed
session cookie.

## Migrating a route

Before:

```ts
import { connectToDB } from "@/lib/mongoDB";
import Product from "@/lib/models/Product";

export const GET = async (req: NextRequest) => {
  await connectToDB();
  const products = await Product.find();
  return NextResponse.json(products);
};
```

After:

```ts
import { requireTenantContext, withCors } from "@/lib/tenant-context";

export const GET = async (req: NextRequest) => {
  const { ctx, error } = await requireTenantContext(req);
  if (error) return error;
  const { Product } = ctx.models;

  const products = await Product.find();
  const response = NextResponse.json(products);
  if (!ctx.authenticated) {
    response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  }
  return withCors(req, response);
};
```

`app/api/products/route.ts` is the worked reference.

Un-migrated routes still use the default connection, which points at
`LEGACY_DB_NAME`. That keeps Truly Didas working during the migration. **Remove
`LEGACY_DB_NAME` once every route is converted** - until then, an un-migrated
route always reads that one store.

## Adding a store

```bash
bun --env-file=.env scripts/seed-platform.mjs   --slug <slug> --name "<Store Name>"   --db <existing mongo database name>   --store-url https://<storefront domain>   --username <login> --password '<strong password>'
```

Re-running with the same `--slug` updates in place rather than duplicating.

**Usernames are unique across the whole platform**, because the username is what
selects the store. Two clients cannot both use `admin`.

### Where each store's secrets come from

A store's Stripe and SMTP credentials currently live in its own admin repo's
`.env`. Three ways to get them in, in order of convenience:

| Flag | Use when |
|---|---|
| `--secrets-from <path/to/.env>` | You have that store's old repo checked out |
| `--from-env` | The values are in the `.env` this script was launched with |
| `--stripe-secret`, `--smtp-host`, ... | Pasting values by hand |

Recognised keys when reading a file: `STRIPE_SECRET_KEY` (or
`NEXT_PUBLIC_STRIPE_SECRET_KEY`), `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`,
`STRIPE_WEBHOOK_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`,
`NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `ECOMMERCE_STORE_URL`.

> **Only use `--from-env` for Truly Didas.** The `.env` in this repo holds *its*
> Stripe and SMTP credentials. Passing `--from-env` while seeding another store
> would give that store Truly Didas' payment keys - exactly the leak this
> architecture exists to prevent.

The script prints a warning when a tenant ends up with no secrets configured.

## Development databases

Every store gets a dev database. The name comes from the tenant's dev profile,
falling back to `<dbName>-dev`:

| Store | Production | Development |
|---|---|---|
| trulydidas | `khati-ghee-admin` | `khati-ghee-admin-dev` |
| salman-cables | `salman-cables-admin` | `salman-cables-admin-dev` |
| sleepdreem | `sleepdreem-admin` | `sleepdreem-admin-dev` |

Create or refresh them all at once:

```bash
bun --env-file=.env scripts/clone-all-to-dev.mjs --dry-run   # show the plan
bun --env-file=.env scripts/clone-all-to-dev.mjs             # do it
bun --env-file=.env scripts/clone-all-to-dev.mjs --slug trulydidas
```

This wipes each destination before copying, so it is destructive to the **dev**
database only. It refuses to run if a source and destination resolve to the same
name.

### Fail-safes

Two rules make it hard to damage a live store from a dev machine:

1. **A dev run never falls through to a production database.** With no
   `APP_ENV` set at all, resolution still lands on the `-dev` name. Reaching
   production requires `ALLOW_PROD_DB_IN_DEV=true`, set deliberately.
2. **Dev secrets never fall back to production secrets.** An unset dev Stripe
   key stays empty, so a dev checkout fails loudly rather than charging a live
   card. Same for SMTP.

The tenant registry itself (`platform`) is shared between environments, because
the dev/production difference is expressed *inside* each tenant document. You
register a store once, not twice.

## Environments

Local development needs no flag: `next dev` sets `NODE_ENV=development`, and
resolution defaults to development whenever nothing says otherwise. That is why
your machine reads the `-dev` databases.

Production is configured entirely through the host's environment variables -
`.env` is gitignored and never ships.

### Production variables

| Variable | Value | Notes |
|---|---|---|
| `APP_ENV` | `production` | Set explicitly. Do not rely on `NODE_ENV`. |
| `MONGODB_URL` | same cluster | One cluster holds every store's database |
| `AUTH_SECRET` | 32+ chars | May differ from local; a mismatch only means sessions do not carry across |
| `PLATFORM_ENC_KEY` | **identical to the one used when seeding** | See below |
| `PLATFORM_DB_NAME` | `platform` | Same registry as local |
| `MONGO_MAX_POOL_SIZE` | `10` | Keep low on serverless |
| `LEGACY_DB_NAME` | `khati-ghee-admin` | Remove once every route is migrated |

Do **not** set `ALLOW_PROD_DB_IN_DEV` in production - it is only meaningful in
development and setting it there signals the opposite of what you want.

### Trap 1: the encryption key must match

Tenant secrets are encrypted with `PLATFORM_ENC_KEY` at seed time and decrypted
at request time. The registry is shared between environments, so if production
has a *different* key than the machine that seeded the tenant, decryption fails
and every Stripe and SMTP call breaks - with a confusing error, not an obvious
one.

Copy the exact same `PLATFORM_ENC_KEY` into the host. If it is ever rotated,
every tenant must be re-seeded with the new key.

### Trap 2: preview deployments

Vercel builds preview and production deployments with `NODE_ENV=production`. A
preview would therefore resolve to **live** databases.

Set `APP_ENV` per environment scope:

| Scope | `APP_ENV` |
|---|---|
| Production | `production` |
| Preview | `development` |
| Development | `development` |

### Seeding only happens once

The `platform` registry lives on the same cluster in both environments, and the
dev/production split is expressed *inside* each tenant document. So seeding from
your local machine already configures production - there is no separate
production seed step.

### Verifying a deployment

Sign in, then request:

```
GET /api/platform/health
```

It reports the active environment, the database the session actually resolves
to, and whether Stripe/SMTP/Cloudinary are configured - without ever returning a
secret value. In production you want `"environment": "production"` and
`resolvedDb` equal to `productionDb`.

## Authorization

The proxy deliberately lets `/api` through so storefronts can reach it, so
**every route states its own access rule**. Before this migration only 2 of 40
did, which meant `POST /api/products`, `/api/settings` and `/api/seed` were
open to anyone.

- **Admin-only** (35 handlers): `requireAdmin(req)` from `lib/api-auth.ts`.
- **Public** (the storefront surface): derived from what the storefront actually
  calls, not from what happened to be reachable.
- **Mixed** (`orders/[orderId]` POST, `subscriptions/[id]` POST): one endpoint
  serves both a shopper attaching a payment screenshot and an admin changing
  status. `filterFieldsForCaller()` lets an unauthenticated caller write only
  `paymentProofUrl`; anything else returns 403. Previously a customer could mark
  their own order paid.

Stripe webhooks authenticate by signature, per store: each tenant registers
`/api/t/<slug>/webhooks` and the signature is verified with **that store's**
signing secret.

## Per-tenant services

Module-level singletons are gone - the first store to warm an instance would
otherwise own every subsequent charge and every outbound email.

| Service | Accessor |
|---|---|
| Stripe | `getStripe(tenant)` / `tryGetStripe(tenant)` |
| Mail | `sendMail(tenant, to, subject, html, text?)` |

Email templates no longer read `ECOMMERCE_STORE_URL` or `ADMIN_DASHBOARD_URL`
from the environment. They emit `{{STORE_URL}}` and `{{ADMIN_URL}}`
placeholders, and `sendMail` substitutes them from the tenant it is given - so a
client's order emails link to *their* storefront.

## Managing a store from the dashboard

**Settings → Store config** (`/settings/store`) edits everything that used to be
an environment variable: name, logo, storefront URL, allowed origins, feature
toggles, Cloudinary, and the Stripe/SMTP credentials.

Credentials are write-only in the UI. Existing values are never sent to the
browser - a field shows only whether a secret is set plus its last four
characters, and a blank field means "keep the current value" so a stray save
cannot wipe a live Stripe key.

The page also prints the exact `VITE_API_URL` and webhook URL for that store.

## Commerce configuration

Where `/settings/store` covers *infrastructure* (which database, which Stripe
account), **Settings** (`/settings`) covers *how the store sells*. It is stored in
the tenant's own `settings` collection, not the platform registry, so a store
owner can edit it and the storefront can read it over the public
`GET /api/settings` endpoint.

| Tab | Controls |
|---|---|
| Regional | `region.currency`, `region.locale`, `region.country` |
| Payments | Stripe vs manual, promotion codes, address/phone collection, invoices, order minimums, redirect paths |
| Shipping | Allowed countries, shipping rates, free-shipping threshold |
| Tax | Stripe Tax on/off |
| Pantry Club | Plan name, price, Stripe Price ID |
| Wholesale | Minimum order quantity |

Read it with `getStoreConfig(ctx)` (`lib/store-config.ts`), which merges the
stored document over `DEFAULT_STORE_CONFIG` and caches per tenant for 60s -
`POST /api/settings` calls `invalidateStoreConfig(slug)`. A store that has never
opened the page gets the defaults, which reproduce the previous hardcoded
behaviour exactly (CAD, `CA`/`US`, $5.99 standard shipping).

Currency helpers live in `lib/currency.ts`. Use `formatMoney` for display and
**`toMinorUnits(amount, currency)` for anything sent to Stripe** - `* 100` is
wrong for zero-decimal currencies such as JPY. In the admin UI, client
components get the store's currency from `useMoney()`
(`components/providers/StoreConfigProvider`), seeded once in the dashboard
layout; server components call `getSessionStoreConfig()`.

**Checkout is server-authoritative.** `POST /api/checkout` ignores any
`currency` or `pricing` sent in the request body and derives both from this
config - a storefront cannot choose the settlement currency or set its own
shipping cost.

> Stripe does not onboard accounts in every region it can display. PKR is the
> case in hand: a Pakistani store must run `checkoutMethod: "manual"`. The
> Regional tab warns when the selected currency and Stripe are incompatible.

## Security notes

- `.env` is gitignored here. It is committed in the old `truly-didas-admin`
  repo; those credentials should be rotated.
- `AUTH_SECRET` is required and no longer derived from the admin password, so
  changing a password does not invalidate every session.
- Lockout counters live in Mongo, not process memory - an in-process Map does
  not rate-limit anything across serverless instances.
- CORS is per-tenant. The old `Allow-Origin: *` with `Allow-Credentials: true`
  is gone; origins come from the tenant's `allowedOrigins`.
- A session token carries its tenant slug inside the HMAC, so a tampered slug
  fails verification.
