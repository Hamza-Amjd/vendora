# Campaigns & server-side pricing

A store-configurable promotions engine (free shipping, order and product
discounts with spend/quantity tiers, Buy X Get Y, free gifts, and unique
codes) evaluated **server-side**, so a promotion can't be spoofed by
editing the browser's localStorage or request body the way the
storefront's current client-side "first order free shipping over $40"
perk can.

**Status: all 5 phases built** (engine, admin CRUD, checkout/webhook/manual
integration, codes, display/popup, stats & polish). All six campaign types
are enabled — see `TYPE_META` in `lib/campaigns/schema.ts` if a type ever
needs to be staged off again. See "What's left" at the end of this file
for the handful of things still worth doing.

## Is it safe to turn on?

**Nothing changes until a store sets `Setting.checkout.pricingMode` to
`"server"`** (Settings → Payments → "Pricing engine"). The default,
`"legacy"`, leaves checkout, the Stripe webhook and manual orders exactly
as they behave today — including trusting `body.pricing.shipping`, the
thing that makes the storefront's current promo work.

Before switching a store:

1. **Backfill order match keys.** `bun scripts/backfill-order-keys.mjs
   --slug <slug>` (or `--dev` for the dev DB). Without this, every
   customer looks like a first-time buyer to a "first order" campaign,
   because eligibility is decided by `Order.customerEmailKey` — see
   `lib/campaigns/identity.ts`. The readiness check in Settings →
   Payments shows how many orders are still missing it.
2. **Check the size-price audit** (same script, `--audit-prices`, or the
   readiness panel). `Product.sizes[].priceChange` is priced as an
   **absolute** size price when positive (matching the admin form's "Size
   Price, 0 = base price" label and the legacy Stripe checkout route) —
   but the **storefront currently adds it to the base price**. Re-pricing
   from the DB in server mode uses the absolute interpretation. If any
   product has a positive size price, review it before switching, or
   prices for that product will change.
3. **Re-create any storefront-only promo as a Campaign.** The
   `FREESHIP40` localStorage flag in `truly-didas-store` is enforced
   nowhere on the server and will simply be ignored by server-mode
   checkout. Build the equivalent ("First order free shipping over $40")
   under Marketing → Campaigns instead.

The storefront itself is **not wired up to this API yet** — see
"Storefront integration" below for what it needs to send once it is.

## How pricing works, end to end

```
cartItems[] (from the browser) ──► lib/pricing/reprice.ts ──► DB-priced lines
                                                                    │
live Campaigns (lib/campaigns/cache.ts) ───────────────────────────┤
submitted codes (lib/campaigns/codes.ts resolveCodes) ─────────────┤
                                                                    ▼
                                                     lib/campaigns/engine.ts (pure)
                                                                    │
                                                                    ▼
                                                         lib/pricing/quote.ts (Quote)
                                                        /                        \
                      lib/pricing/stripe-session.ts                    app/api/orders/manual
                      (Stripe Checkout)                                 (e-transfer orders)
                                │
                                ▼
                      app/api/webhooks (records appliedCampaigns, redeems codes)
```

- **`lib/pricing/reprice.ts`** re-prices every cart line from the Product
  DB — never from `item.price`. Sizes, bundle variants and Mix & Match
  follow the same rules the storefront and legacy checkout already use
  (see the file's header comment).
- **`lib/campaigns/engine.ts`** is a pure function: no database, no
  `Date.now()`. Three stacking stages run in order — **product**
  (product discount / volume / BXGY / gift; a cart unit is discounted by
  at most one campaign), **order** (order discount, spread back across
  lines with `allocate`), **shipping** (free shipping; only the single
  best-saving campaign wins, measured on the post-discount subtotal). It
  also reports `progress` entries ("add $12.50 more for free shipping")
  for anything close but not there yet, and runs the cart twice when a
  code is present (once with the code, once automatic-only) to make sure
  a code never makes the customer worse off than not using one.
- **`lib/pricing/quote.ts`** (`buildQuote`) wires the above together,
  plus only the customer-history, usage-limit, gift-product and code
  queries the loaded campaigns actually need. It's the single code path
  used by `/api/cart/quote`, server-mode checkout, server-mode manual
  orders and the admin simulator — so all four always agree.
- Checkout **always re-prices with `fresh: true`**, bypassing the
  30-second campaign cache (`CAMPAIGN_CACHE_TTL_MS`). Only the
  display/quote endpoints tolerate a few seconds of staleness.

### "First order" eligibility

Decided by `Order.customerEmailKey` (normalized email — lowercase,
`+tag` stripped, Gmail dots ignored; see `lib/campaigns/identity.ts`), not
by any client-side flag. An order counts as "placed" if
`status !== "Cancelled"` and `paymentStatus` isn't `"Failed"` or
`"Refunded"`. There are no customer accounts in this codebase, so this is
necessarily per-email, not per-person — a customer using two email
addresses looks like two different first-time buyers.

**Post-payment abuse flag, not a block.** If a `first_order` campaign
applied and the paid order's phone or shipping address matches a
*different* email's past order, the order is tagged
`repeat-customer-suspect` (shown as a warning on the order detail page).
If the email Stripe actually charged differs from the one that qualified
pre-redirect, it's tagged `campaign-review`. Neither blocks the order —
an admin decides what to do with a flagged one.

### Stripe mapping

- A merchandise discount becomes **one per-session Stripe coupon**
  (`discounts: [{ coupon }]`) — Stripe allows only one `discounts` entry
  per session, and it's mutually exclusive with `allow_promotion_codes`.
  `allow_promotion_codes` is therefore only set when there's no campaign
  discount, so a storefront-typed code (e.g. the newsletter's
  `WELCOME10`) keeps working whenever no campaign applies.
- A shipping discount is a lower `shipping_options` amount — Stripe
  coupons never discount shipping.
- A free gift is a **full-price line covered by the coupon**, not a `$0`
  line.
- A submitted code we can't resolve ourselves falls back to looking it up
  as a **Stripe promotion code** (`lib/campaigns/stripe-promo.ts`) —
  used only when our own campaigns produced no discount of their own.
- Session `metadata.pricing = "server"` tells the webhook to read
  `metadata.applied` (encoded `id:amount:shippingDiscount:codeId,...`,
  up to 8 entries) and `metadata.emailKey`, and to record
  `Order.appliedCampaigns` and redeem any codes used.
- A single-use code (`maxUses: 1`) is **locked** for 30 minutes at
  checkout-session creation (`lib/campaigns/codes.ts` `lockSingleUse`),
  with the session's own `expires_at` set to match, so two concurrent
  checkouts can't both "win" it. Shared/multi-use codes are never locked.

### Usage tracking — no separate collection

A campaign's "uses" are **`Order.appliedCampaigns`** entries on
non-cancelled, non-failed/refunded orders — not a separate redemption
ledger. Cancelling or refunding an order automatically frees its use and
lowers that campaign's stats; there's no reversal step to get wrong.
Per-code usage (`CampaignCode.uses`/`maxUses`) is tracked separately on
the code document itself.

## Storefront integration (not done yet)

Once `truly-didas-store` (or another storefront) is wired up, server mode
expects:

- **`POST /api/t/<slug>/cart/quote`** `{ items, email?, codes? }` → a
  `Quote` (re-priced lines, `applied`, `rejectedCodes`, `progress`,
  `shipping`, `totals`). Use this to drive the cart sidebar/page instead
  of the client-side `getShippingFee()` logic in `cartStore.ts`. Returns
  `409 {enabled: false}` while the store is in legacy mode.
- **`POST /api/t/<slug>/checkout`** gains two optional fields:
  `email` (collected *before* the Stripe redirect — needed for
  `first_order`/`returning` conditions, since Stripe doesn't tell the
  server the buyer's email until after payment) and `codes: string[]`
  (up to 5). `pricing` is still accepted but **ignored** in server mode.
  A `409` means a single-use code in the cart was just claimed elsewhere
  — ask the customer to retry.
- **`POST /api/t/<slug>/orders/manual`** gains the same optional `codes`
  field (nothing sends it yet — there's no promo-code field on the
  manual-payment form); `shippingAmount`/`totalAmount` in the body are
  ignored in server mode regardless.
- **`GET /api/t/<slug>/campaigns/active`** → `{ campaigns: [...] }`, the
  display payload (badge, cart/progress/applied message templates with
  `{remaining}`/`{threshold}` tokens, announcement bar, popup) for every
  live campaign with something to show. Cache it client-side for ~60s;
  the response already sets a browser `Cache-Control`.
- **`POST /api/t/<slug>/campaigns/claim`** `{ campaignId, email, hp: "" }`
  → `{ success: true, code? }`. What a popup's email-capture form posts
  to. `hp` is a honeypot field — render it visually hidden
  (`display:none`/off-screen, never `type="hidden"`, which some bots skip)
  and leave it empty for real visitors. A code-triggered campaign
  returns a code bound to that email; submitting the same email again
  returns the same code.
- **Bundle variants** should send a stable `variantId` once available
  (`bundleProducts[i].id`, stringified) alongside `title` — reprice.ts
  falls back to matching by `title` when it's missing, which is what
  today's storefront already sends.

## Admin

Marketing → Campaigns.

- **New campaign** starts with a template gallery (first-order free
  shipping, spend & save tiers, BOGO, buy 3+ save 10%, free gift, flash
  sale on a collection) or "start from scratch" — every field stays
  editable either way (`lib/campaigns/templates.ts`).
- **Basics → Stats (once saved) → Benefit → Conditions → Limits →
  Combine with other campaigns → Schedule → Display → Codes (if
  code-triggered) → Test a cart**, in that order on the campaign edit
  page. The list and detail pages show redemptions and discount given
  (`lib/campaigns/stats.ts`, an `Order.appliedCampaigns` aggregation —
  no separate stats table).
- **Duplicate** (detail page) copies a campaign as a new draft with " (copy)"
  appended to its name/title.
- **"Test a cart" simulator** (`/api/campaigns/preview`) runs the real
  engine — including draft and paused campaigns, and unsaved edits to the
  one you're looking at — against product IDs, quantities, an email and
  an optional code you type in, so you can verify behaviour before
  flipping a store to server pricing or activating anything.
- **Codes panel** (shown once a code-triggered campaign is saved): add
  one shared code, or generate a batch of unique single-use codes
  (unambiguous alphabet — no `0/O/1/I/L`), with CSV export.
- **No live product/collection search yet** — targets and the gift
  product are entered as raw IDs (copy from a product's URL in Products).
  A picker can replace the input without changing the field shape.
- **Orders** has a "N flagged" toggle (Marketing's `campaign-review` /
  `repeat-customer-suspect` tags) next to Refresh, client-side over the
  already-loaded order list.

## What's left

- **Per-campaign targeting polish**: a real product/collection search
  instead of pasting IDs; `conditions.targets.collectionIds` isn't
  exercised by the admin form's `TargetPicker` as thoroughly as
  `productIds`.
- **A combined-savings comparison for the Stripe-promo-code fallback**:
  today a campaign discount always wins over a Stripe promotion code
  found via the fallback lookup, even if the Stripe one would've been
  worth more — see the ruling in `lib/campaigns/stripe-promo.ts`'s
  header comment. Only matters once a storefront actually posts a
  `codes` array to our API (nothing does yet).
- **Nothing in this project has been run against a live Stripe/Mongo
  connection** — every check here is `tsc --noEmit`, `bun run lint`, and
  `bun scripts/check-campaign-engine.ts` (43 assertions covering the pure
  engine, identity normalizers and code formatting). Before relying on
  this in production: run the backfill script for real, flip a `-dev`
  tenant to `pricingMode: "server"`, and complete a real Stripe
  test-mode checkout end to end.
