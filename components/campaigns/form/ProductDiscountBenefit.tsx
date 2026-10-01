"use client";

import { useFormContext } from "react-hook-form";

import { Input } from "@/components/ui/input";
import FormSection from "@/components/layout/FormSection";
import type { CampaignInput } from "@/lib/campaigns/schema";

const selectClass = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground";

/** product_discount: a flat %/$ off every matching product currently in the cart. */
export default function ProductDiscountBenefit() {
  const { register, watch } = useFormContext<CampaignInput>();
  const kind = watch("benefit.discount.kind");

  return (
    <FormSection title="Benefit" description="Applies to every unit of a matching product in the cart.">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="text-sm font-medium text-foreground">Discount type</label>
          <select className={`${selectClass} mt-1.5`} {...register("benefit.discount.kind")}>
            <option value="percent">Percent off</option>
            <option value="fixed">Fixed amount off</option>
          </select>
        </div>
        <div>
          <label className="text-sm font-medium text-foreground">{kind === "percent" ? "Percent off (0-100)" : "Amount off, per unit"}</label>
          <Input type="number" min={0} step={0.01} className="mt-1.5" {...register("benefit.discount.value", { valueAsNumber: true })} />
        </div>
        <div>
          <label className="text-sm font-medium text-foreground">Max discount (0 = uncapped)</label>
          <Input type="number" min={0} step={0.01} className="mt-1.5" {...register("benefit.discount.maxAmount", { valueAsNumber: true })} />
        </div>
      </div>
    </FormSection>
  );
}
