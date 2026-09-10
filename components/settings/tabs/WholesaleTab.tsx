"use client";

import { Input } from "@/components/ui/input";
import { Callout, Field, Section } from "./ui";
import type { TabProps } from "./types";

const WholesaleTab = ({ settings, update }: TabProps) => (
  <div className="space-y-4">
    <Section
      title="Wholesale requests"
      description="Rules applied to trade enquiries submitted from the storefront."
    >
      <Field
        label="Minimum quantity per product"
        htmlFor="wholesaleMinQuantity"
        hint="Requests with any line below this are rejected."
      >
        <Input
          id="wholesaleMinQuantity"
          type="number"
          min={1}
          value={settings.wholesale.minQuantity}
          onChange={(e) =>
            update({ wholesale: { minQuantity: Number(e.target.value) } })
          }
        />
      </Field>

      <Callout>
        This applies to new requests only. Existing requests keep the quantities they were
        submitted with.
      </Callout>
    </Section>
  </div>
);

export default WholesaleTab;
