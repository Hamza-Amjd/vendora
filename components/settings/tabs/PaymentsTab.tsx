"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatMoney } from "@/lib/currency";
import { Callout, CardChoice, Field, Section, ToggleRow } from "./ui";
import type { TabProps } from "./types";

const PaymentsTab = ({ settings, update }: TabProps) => {
  const { checkout, region } = settings;
  const setCheckout = (patch: Partial<typeof checkout>) =>
    update({ checkout: { ...checkout, ...patch } });

  return (
    <div className="space-y-4">
      <Section
        title="Payment method"
        description="How customers pay at checkout, store-wide."
      >
        <CardChoice
          value={settings.checkoutMethod}
          onChange={(checkoutMethod) => update({ checkoutMethod })}
          options={[
            {
              value: "stripe",
              title: "Stripe",
              description: "Instant card payment, auto-confirmed.",
            },
            {
              value: "manual",
              title: "E-Transfer / Bank",
              description: "Manual payment, verified by you.",
            },
          ]}
        />

        {settings.checkoutMethod === "manual" ? (
          <Field
            label="Payment instructions shown to customers"
            htmlFor="manualPaymentInstructions"
            hint="Shown exactly as written on the order confirmation page. Include everything they need: e-transfer email, bank details, or both."
          >
            <Textarea
              id="manualPaymentInstructions"
              rows={7}
              placeholder={"e.g.\nE-Transfer to: payments@example.com\n\nOr bank deposit:\nBank: Example Bank\nAccount name: Example Store\nAccount #: 000000000"}
              value={settings.manualPaymentInstructions}
              onChange={(e) => update({ manualPaymentInstructions: e.target.value })}
            />
          </Field>
        ) : null}
      </Section>

      <Section
        title="Stripe checkout behaviour"
        description="Applies to the hosted Stripe Checkout page. Ignored in manual payment mode."
      >
        <ToggleRow
          label="Allow promotion codes"
          hint="Shows the discount code field at checkout."
          checked={checkout.allowPromotionCodes}
          onChange={(allowPromotionCodes) => setCheckout({ allowPromotionCodes })}
        />
        <ToggleRow
          label="Collect phone number"
          checked={checkout.collectPhoneNumber}
          onChange={(collectPhoneNumber) => setCheckout({ collectPhoneNumber })}
        />
        <ToggleRow
          label="Create an invoice for every order"
          hint="Generates a hosted Stripe invoice customers can download."
          checked={checkout.createInvoice}
          onChange={(createInvoice) => setCheckout({ createInvoice })}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Billing address" htmlFor="billingAddressCollection">
            <select
              id="billingAddressCollection"
              value={checkout.billingAddressCollection}
              onChange={(e) =>
                setCheckout({ billingAddressCollection: e.target.value as "auto" | "required" })
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="auto">Only when required</option>
              <option value="required">Always collect</option>
            </select>
          </Field>
          <Field
            label="Create Stripe customer"
            htmlFor="customerCreation"
            hint="&quot;Always&quot; keeps a customer record even for one-off guests."
          >
            <select
              id="customerCreation"
              value={checkout.customerCreation}
              onChange={(e) =>
                setCheckout({ customerCreation: e.target.value as "if_required" | "always" })
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value="if_required">Only when required</option>
              <option value="always">Always</option>
            </select>
          </Field>
        </div>
      </Section>

      <Section
        title="Order rules"
        description="Server-enforced limits. The storefront cannot override these."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={`Minimum order (${region.currency})`}
            htmlFor="orderMinimum"
            hint={
              checkout.orderMinimum > 0
                ? `Carts below ${formatMoney(checkout.orderMinimum, region)} are rejected.`
                : "0 disables the check."
            }
          >
            <Input
              id="orderMinimum"
              type="number"
              min={0}
              step={0.01}
              value={checkout.orderMinimum}
              onChange={(e) => setCheckout({ orderMinimum: Number(e.target.value) })}
            />
          </Field>
          <Field
            label={`Custom product minimum (${region.currency})`}
            htmlFor="customProductMinPrice"
            hint="Floor for build-your-own product orders."
          >
            <Input
              id="customProductMinPrice"
              type="number"
              min={0}
              step={0.01}
              value={checkout.customProductMinPrice}
              onChange={(e) => setCheckout({ customProductMinPrice: Number(e.target.value) })}
            />
          </Field>
        </div>
        <ToggleRow
          label="Collect shipping on custom products"
          hint="Off matches the custom-order flow: Stripe skips address and shipping rates. Turn on if a custom piece still needs to ship."
          checked={checkout.customProductCollectShipping}
          onChange={(customProductCollectShipping) => setCheckout({ customProductCollectShipping })}
        />
      </Section>

      <Section
        title="Redirect paths"
        description="Where Stripe sends the customer afterwards, relative to your storefront URL."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Order success" htmlFor="successPath">
            <Input
              id="successPath"
              value={checkout.successPath}
              onChange={(e) => setCheckout({ successPath: e.target.value })}
            />
          </Field>
          <Field label="Order cancelled" htmlFor="cancelPath">
            <Input
              id="cancelPath"
              value={checkout.cancelPath}
              onChange={(e) => setCheckout({ cancelPath: e.target.value })}
            />
          </Field>
          <Field label="Subscription success" htmlFor="subscriptionSuccessPath">
            <Input
              id="subscriptionSuccessPath"
              value={checkout.subscriptionSuccessPath}
              onChange={(e) => setCheckout({ subscriptionSuccessPath: e.target.value })}
            />
          </Field>
          <Field label="Subscription cancelled" htmlFor="subscriptionCancelPath">
            <Input
              id="subscriptionCancelPath"
              value={checkout.subscriptionCancelPath}
              onChange={(e) => setCheckout({ subscriptionCancelPath: e.target.value })}
            />
          </Field>
          <Field label="Custom product success" htmlFor="customProductSuccessPath">
            <Input
              id="customProductSuccessPath"
              value={checkout.customProductSuccessPath}
              onChange={(e) => setCheckout({ customProductSuccessPath: e.target.value })}
            />
          </Field>
          <Field label="Custom product cancelled" htmlFor="customProductCancelPath">
            <Input
              id="customProductCancelPath"
              value={checkout.customProductCancelPath}
              onChange={(e) => setCheckout({ customProductCancelPath: e.target.value })}
            />
          </Field>
        </div>
        <Callout>
          Paths must exist on your storefront. A wrong path only breaks the redirect after
          payment — the order itself is still recorded by the webhook.
        </Callout>
      </Section>
    </div>
  );
};

export default PaymentsTab;
