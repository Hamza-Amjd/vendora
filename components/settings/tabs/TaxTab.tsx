"use client";

import { Callout, CardChoice, Section } from "./ui";
import type { TabProps } from "./types";

const TaxTab = ({ settings, update }: TabProps) => {
  const { checkout } = settings;

  return (
    <div className="space-y-4">
      <Section
        title="Tax calculation"
        description="How tax is applied on the Stripe Checkout page."
      >
        <CardChoice
          value={checkout.taxMode}
          onChange={(taxMode) => update({ checkout: { ...checkout, taxMode } })}
          options={[
            {
              value: "automatic",
              title: "Stripe Tax",
              description: "Stripe calculates tax from the customer's address.",
            },
            {
              value: "none",
              title: "No tax",
              description: "Prices are charged as-is, tax-inclusive or exempt.",
            },
          ]}
        />

        {checkout.taxMode === "automatic" ? (
          <Callout>
            Stripe Tax requires a registered head office and at least one active tax
            registration in your Stripe dashboard. If Stripe rejects the request, checkout
            automatically retries without tax rather than failing the sale — so a
            misconfigured account silently sells untaxed. Set this to <strong>No tax</strong>{" "}
            if that is what you actually want.
          </Callout>
        ) : (
          <Callout>
            Orders will record a tax amount of zero. If your prices already include tax,
            this is the correct setting.
          </Callout>
        )}
      </Section>
    </div>
  );
};

export default TaxTab;
