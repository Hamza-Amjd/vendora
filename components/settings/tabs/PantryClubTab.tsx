"use client";

import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/currency";
import { Callout, Field, Section } from "./ui";
import type { TabProps } from "./types";

const PantryClubTab = ({ settings, update }: TabProps) => {
  const { region } = settings;
  const manual = settings.checkoutMethod === "manual";

  return (
    <div className="space-y-4">
      <Section
        title="Plan"
        description="The recurring membership customers can subscribe to."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Plan name" htmlFor="pantryClubPlanName">
            <Input
              id="pantryClubPlanName"
              value={settings.pantryClubPlanName}
              onChange={(e) => update({ pantryClubPlanName: e.target.value })}
            />
          </Field>
          <Field
            label={`Monthly price (${region.currency})`}
            htmlFor="pantryClubPrice"
            hint={
              settings.pantryClubPrice > 0
                ? `Displayed as ${formatMoney(settings.pantryClubPrice, region)} per month.`
                : undefined
            }
          >
            <Input
              id="pantryClubPrice"
              type="number"
              min={0}
              step={0.01}
              value={settings.pantryClubPrice}
              onChange={(e) => update({ pantryClubPrice: Number(e.target.value) })}
            />
          </Field>
        </div>
      </Section>

      {manual ? (
        <Callout>
          In manual payment mode the price above is what customers are told to send by
          e-transfer or bank deposit. You collect each renewal yourself — nothing is
          charged automatically.
        </Callout>
      ) : (
        <Section
          title="Stripe price"
          description="The recurring Price object subscriptions are created against."
        >
          <Field
            label="Stripe Price ID"
            htmlFor="pantryClubPriceId"
            hint="Found in your Stripe dashboard under Products → your plan → Pricing. Starts with price_."
          >
            <Input
              id="pantryClubPriceId"
              value={settings.pantryClubPriceId}
              placeholder="price_1AbCdEfGhIjKlMnO"
              onChange={(e) => update({ pantryClubPriceId: e.target.value.trim() })}
            />
          </Field>

          {!settings.pantryClubPriceId ? (
            <Callout tone="warning">
              No price configured. Subscription checkout falls back to a product&apos;s own
              Stripe price ID; if none is set either, joining the club fails with
              &ldquo;No subscription price configured&rdquo;.
            </Callout>
          ) : null}

          <Callout>
            The price must be created in {region.currency} in Stripe. Stripe charges
            whatever currency the Price object was created with — changing the currency
            here does not change an existing Stripe price.
          </Callout>
        </Section>
      )}
    </div>
  );
};

export default PantryClubTab;
