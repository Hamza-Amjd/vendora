# Admin Wholesale – Full Control, Production-Ready Plan

## Current State Summary

- **List page** (`app/(dashboard)/wholesale/page.tsx`): Fetches by status filter; stats derived client-side from current fetch (so stats are wrong when filtering); no server-side pagination in UI; export CSV has typo and German locale; no Delete from table.
- **Detail page** (`app/(dashboard)/wholesale/[requestId]/page.tsx`): Read-only contact/products/delivery; status + admin notes update; Approve/Reject quick actions; no print, no resend email, no timeline, no delete; dates use `de-DE`.
- **Columns** (`components/wholesale/WholesaleColumns.tsx`): Currency shown as EUR / de-DE; no Request ID column; Dropdown "Delete" and "Update status" have no handlers.
- **API**: GET list supports pagination and status filter; GET one, PUT, DELETE exist. No stats endpoint; no "resend email" endpoint.
- **Model**: Single `adminNotes`; no status history/timeline.

---

## 1. List Page – Full Control & Better UX

### 1.1 Accurate stats (server-side)

- **Add** `GET /api/wholesale/stats` returning `{ total, pending, reviewed, approved, rejected, completed }` (counts from DB).
- **List page**: On load (and after refresh), call `/api/wholesale/stats` and set stats from response. Stats no longer depend on current filter.

### 1.2 Pagination and search

- **List page**: Use API pagination: pass `page` and `limit` (e.g. 10 or 20) to `GET /api/wholesale?status=...&page=1&limit=10`. Display "Page X of Y" and Prev/Next (and optionally page size selector).
- **Search**: Keep client-side search by name/email/phone on the current page, OR add server-side search: `GET /api/wholesale?search=...` (search by contactName, email, phone) and combine with status + pagination. Prefer server-side for large datasets.

### 1.3 Table and columns

- **Add column** "Request ID" (short): e.g. `#${_id.slice(-6).toUpperCase()}`, link to detail. Helps quick reference and support.
- **WholesaleColumns**: Format currency as **CAD** with **en-CA** (or `undefined` for user locale). Fix any `de-DE` / EUR.
- **Actions dropdown**:
  - **View details** – already navigates to detail.
  - **Copy ID** – keep.
  - **Delete** – open confirmation dialog; on confirm call `DELETE /api/wholesale/:id`, then remove from list or refetch; show toast.
  - Remove or repurpose "Update status" (e.g. open detail in new tab or remove).

### 1.4 Export

- Fix CSV export: use correct total (e.g. `$${request.orderTotal}` or formatted CAD).
- Use **en-CA** (or neutral) for date formatting in CSV.
- Optional: export full product lines (product name, qty, unit price, total per line) in a second sheet or flattened rows.

### 1.5 UI polish

- Empty state: when `filteredRequests.length === 0`, show a clear message and CTA (e.g. "No wholesale requests match your filters" with button to clear filters).
- Loading: skeleton rows or spinner for table while loading.
- Toasts: success on refresh; success/error on export and delete.

---

## 2. Detail Page – Full Control & More Details

### 2.1 Header and actions

- **Title**: Show short Request ID in header (e.g. "Wholesale Request #A1B2C3") and make it prominent.
- **Actions bar** (top right):
  - **Print** – `window.print()` with a print-specific CSS class that hides nav/sidebar and shows only the request content (reuse pattern from OrderDetailsClient if present).
  - **Save** – keep "Update Request" for status + admin notes; consider a sticky bar on scroll for quick save.
  - **Delete request** – button with confirmation dialog; on confirm `DELETE /api/wholesale/:id`, then redirect to list with toast.

### 2.2 Contact and copy

- **Contact block**: Add "Copy email" and "Copy phone" buttons (or icons) that copy to clipboard and show a short toast ("Copied"). Helps support and outreach.

### 2.3 Products section

- **Product rows**: For each line, if `productId` is populated, show product **image** (thumbnail) and a **link** to admin product page (`/products/[productId]`). Show product name, quantity, unit price, line total; optional: SKU or product ID.
- **Summary**: Keep order total; optionally show subtotal and any notes (e.g. "Prices in CAD").

### 2.4 Delivery and payment

- **Delivery**: Preferred date (formatted en-CA); delivery notes in a clear block.
- **Payment**: Show payment method with Canadian English label (reuse existing `paymentMethodLabel`); no German.

### 2.5 Status and notes

- **Status management**: Keep dropdown + Admin notes textarea. Add short hint: "Changing status will email the customer when set to Reviewed, Approved, Rejected, or Completed."
- **Reject flow**: Optional but recommended: when user selects "Rejected", show a small **modal or inline prompt** to optionally enter a reason (pre-filled into Admin notes or a separate field). Reduces back-and-forth.

### 2.6 Quick actions

- Keep **Approve** and **Reject**; ensure they call the same update flow so status email is sent.
- Optional: **Mark as Completed** button for one-click completion.

### 2.7 Resend email (production must-have)

- **Add** `POST /api/wholesale/[requestId]/resend-email` body `{ type: "confirmation" | "status" }`. For `confirmation`, send the same confirmation template; for `status`, send the current status template (e.g. getWholesaleStatusUpdateTemplate with current status).
- **Detail page**: Add button "Resend confirmation email" and/or "Resend status email" (or one "Resend last email"). Call the new endpoint; show success/error toast. Useful when customer didn’t receive or lost the email.

### 2.8 Dates and locale

- Replace all **de-DE** with **en-CA** (or `toLocaleDateString(undefined, { dateStyle: "medium" })`) for submitted, preferred delivery, reviewed dates.

### 2.9 Request info sidebar

- Show **Source** (e.g. "website"); **Submitted** (date/time); **Reviewed** (date/time if set); **Reviewed by** (keep field; later can be set from auth). Optional: **Last email sent** if you add that to the model later.

---

## 3. API Additions and Tweaks

### 3.1 Stats endpoint

- **GET** `/api/wholesale/stats`: Returns `{ total, pending, reviewed, approved, rejected, completed }` using `WholesaleRequest.countDocuments({ status })` for each. No auth for now (assume admin route is protected by layout).

### 3.2 Search (optional)

- **GET** `/api/wholesale`: Add optional `search` query. If present, use regex or text search on `contactName`, `email`, `phone`. Combine with existing `status`, `page`, `limit`.

### 3.3 Resend email

- **POST** `/api/wholesale/[requestId]/resend-email`: Body `{ type: "confirmation" | "status" }`. Load request; send getWholesaleConfirmationTemplate (confirmation) or getWholesaleStatusUpdateTemplate with current status (status). Return 200 or 400/500 with message.

### 3.4 DELETE

- Already implemented; ensure it returns 404 when request not found and 200 with `{ message }` on success. List and detail will call it from the UI.

---

## 4. Data Model (Optional but Recommended)

### 4.1 Status history

- **Schema**: Add `statusHistory: [{ status: String, at: Date, by: String, note: String }]`. On every status change (in PUT), push `{ status: newStatus, at: new Date(), by: "admin", note: body.adminNotes }`.
- **Detail page**: Add a "Timeline" or "Status history" section showing "Approved on Jan 5, 2025 by admin" etc. Improves accountability and support.

### 4.2 Internal notes vs customer-facing

- Current: `adminNotes` is used in status email when present. If you want staff-only notes, add `internalNotes` and use only `adminNotes` in the email; otherwise keep single `adminNotes` and document that it may be included in status emails.

---

## 5. WholesaleColumns and Table Behavior

- **Request ID column**: Add as first or second column; short ID + link to `/wholesale/[id]`.
- **Currency**: Use CAD and en-CA (or Intl with undefined locale).
- **Dates**: Use en-CA for submittedAt and preferredDeliveryDate.
- **Delete**: Implement in ActionsCell: AlertDialog confirmation → DELETE → refetch or remove row; toast.
- **Reviewed count**: Include "Reviewed" in list page stats and in stats API.

---

## 6. UX Checklist (Production)

- [ ] All dates and numbers use Canadian (en-CA) or neutral locale; no German.
- [ ] All actions (Save, Delete, Resend email, Export) have loading state and success/error feedback (toast).
- [ ] Empty states for list (no requests; no results for filters) and detail (request not found).
- [ ] Responsive: list table scrolls horizontally on small screens; detail cards stack; actions remain usable on mobile.
- [ ] Accessibility: buttons and links have clear labels; dialogs have focus trap and Escape to close.
- [ ] Print: detail page has a print-friendly view (hide sidebar/nav, show only request content).

---

## 7. File-Level Implementation Checklist

| # | Area | File(s) | Action |
|---|------|--------|--------|
| 1 | Stats API | `app/api/wholesale/stats/route.ts` (new) | GET counts by status |
| 2 | List: stats | `app/(dashboard)/wholesale/page.tsx` | Fetch stats from API; add "Reviewed" to stats |
| 3 | List: pagination | `app/(dashboard)/wholesale/page.tsx` | Use page/limit in fetch; add pagination UI |
| 4 | List: export | `app/(dashboard)/wholesale/page.tsx` | Fix CSV $ and dates (en-CA) |
| 5 | List: empty & loading | `app/(dashboard)/wholesale/page.tsx` | Skeleton or spinner; empty state message |
| 6 | Columns | `components/wholesale/WholesaleColumns.tsx` | Request ID column; CAD/en-CA; working Delete with confirm |
| 7 | Detail: header & print | `app/(dashboard)/wholesale/[requestId]/page.tsx` | Short ID in title; Print button + print CSS |
| 8 | Detail: copy contact | `app/(dashboard)/wholesale/[requestId]/page.tsx` | Copy email/phone buttons + toast |
| 9 | Detail: products | `app/(dashboard)/wholesale/[requestId]/page.tsx` | Product image + link to product; optional SKU |
| 10 | Detail: reject reason | `app/(dashboard)/wholesale/[requestId]/page.tsx` | Optional modal for reason when Reject |
| 11 | Detail: delete | `app/(dashboard)/wholesale/[requestId]/page.tsx` | Delete button + confirm; redirect to list |
| 12 | Detail: resend email | `app/(dashboard)/wholesale/[requestId]/page.tsx` | Buttons + call resend API |
| 13 | Detail: locale | `app/(dashboard)/wholesale/[requestId]/page.tsx` | All dates en-CA |
| 14 | Resend API | `app/api/wholesale/[requestId]/resend-email/route.ts` (new) | POST; send confirmation or status email |
| 15 | Optional: search API | `app/api/wholesale/route.ts` | Add `search` query param |
| 16 | Optional: history | `lib/models/WholesaleRequest.ts` + PUT + detail | statusHistory array; show timeline |

---

## 8. Priority Order for Implementation

1. **P0 – Must-have**: Stats API + list stats; list export fix (currency + locale); Columns (Request ID, CAD, Delete with confirm); Detail (print, delete with confirm, copy contact, en-CA dates, resend email API + UI).
2. **P1 – Should-have**: List pagination; Detail product links/images; Reject reason modal; Empty/loading states; Toasts for all actions.
3. **P2 – Nice-to-have**: Server-side search; Status history in model + timeline on detail; Optional "Mark as Completed" quick action.

This plan makes the admin wholesale feature full control, production-ready, with better UI/UX and more details end-to-end.
