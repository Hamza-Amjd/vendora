"use client";

import { useFormContext } from "react-hook-form";

import { Input } from "@/components/ui/input";
import FormSection from "@/components/layout/FormSection";
import { ToggleRow } from "@/components/settings/tabs/ui";
import type { CampaignInput } from "@/lib/campaigns/schema";

/** gift: adds a free product line once the campaign's conditions (e.g. minimum subtotal) are met. */
export default function GiftBenefit() {
  const { register, watch, setValue } = useFormContext<CampaignInput>();
  const requireStock = watch("benefit.gift.requireStock");

  return (
    <FormSection title="Benefit" description="The gift product's ID, from its URL in Products.">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="text-sm font-medium text-foreground">Product ID</label>
          <Input placeholder="Paste the product's ID" className="mt-1.5" {...register("benefit.gift.productId")} />
        </div>
        <div>
          <label className="text-sm font-medium text-foreground">Quantity</label>
          <Input type="number" min={1} step={1} className="mt-1.5" {...register("benefit.gift.quantity", { valueAsNumber: true })} />
        </div>
      </div>
      <div>
        <label className="text-sm font-medium text-foreground">Size (optional)</label>
        <Input placeholder="e.g. 560ml" className="mt-1.5 max-w-xs" {...register("benefit.gift.size")} />
      </div>
      <ToggleRow
        label="Only give the gift while it's in stock"
        hint="Off: the gift is always offered (matches how the rest of checkout doesn't block on stock)."
        checked={requireStock}
        onChange={(v) => setValue("benefit.gift.requireStock", v, { shouldDirty: true })}
      />
    </FormSection>
  );
}
