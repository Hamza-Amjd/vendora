# How to add coupons in Stripe

The admin "Send coupons" feature emails **Stripe promotion codes** to selected customers. You must create both a **coupon** and a **promotion code** in Stripe first.

## 1. Create a coupon

1. Log in to the [Stripe Dashboard](https://dashboard.stripe.com).
2. Go to **Product catalog** → **Coupons** (or **Coupons** in the left sidebar, depending on your Stripe version).
3. Click **Create coupon**.
4. Configure:
   - **Name** (optional): e.g. "10% off for legacy customers".
   - **Discount type**: **Percentage off** (e.g. 10%) or **Amount off** (e.g. $5 CAD).
   - **Duration**: Once, repeating (e.g. 3 months), or forever.
   - **Redemption limits** (optional): max number of times the coupon can be used.
5. Save the coupon.

## 2. Create a promotion code

1. In the same Stripe area, open **Promotion codes** (or create from the coupon’s page).
2. Click **Create promotion code**.
3. **Coupon**: select the coupon you created.
4. **Code**: enter the code customers will type at checkout (e.g. `LEGACY10`, `SAVE5`). Must be unique and typically uppercase with no spaces.
5. Optionally set **First time order** or **Minimum amount**.
6. Save.

## 3. Use it in the admin

1. In the admin dashboard, go to **Customers** → **Send coupons** (or open `/customers/send-coupons`).
2. Select customers (e.g. with orders, top N by spent, or spent at least X).
3. Choose the **Stripe promotion code** from the dropdown (the list is loaded from Stripe; only active promotion codes appear).
4. Click **Send coupon emails**. Each selected customer receives one email containing the promotion code and a link to the store.

Customers enter this code in the checkout on your store when paying with Stripe; the store already has **promotion codes** enabled at checkout.
