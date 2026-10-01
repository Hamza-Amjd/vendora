"use client";

import { useFieldArray, useFormContext } from "react-hook-form";
import { Plus, Trash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FormSection from "@/components/layout/FormSection";
import type { CampaignInput } from "@/lib/campaigns/schema";

const selectClass = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground";

/** order_discount: a flat %/$ off the order, or spend tiers ("spend $50, save $5 / spend $100, save $15"). */
export default function OrderDiscountBenefit() {
  const { control, register, watch } = useFormContext<CampaignInput>();
  const { fields, append, remove } = useFieldArray({ control, name: "benefit.discount.tiers" });
  const kind = watch("benefit.discount.kind");

  return (
    <FormSection title="Benefit" description="A flat discount, or spend tiers — leave tiers empty for a simple flat discount.">
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="text-sm font-medium text-foreground">Discount type</label>
          <select className={`${selectClass} mt-1.5`} {...register("benefit.discount.kind")}>
            <option value="percent">Percent off</option>
            <option value="fixed">Fixed amount off</option>
          </select>
        </div>
        {fields.length === 0 && (
          <div>
            <label className="text-sm font-medium text-foreground">{kind === "percent" ? "Percent off (0-100)" : "Amount off"}</label>
            <Input type="number" min={0} step={0.01} className="mt-1.5" {...register("benefit.discount.value", { valueAsNumber: true })} />
          </div>
        )}
        <div>
          <label className="text-sm font-medium text-foreground">Max discount (0 = uncapped)</label>
          <Input type="number" min={0} step={0.01} className="mt-1.5" {...register("benefit.discount.maxAmount", { valueAsNumber: true })} />
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Spend tiers (optional)</p>
        {fields.map((field, i) => (
          <div key={field.id} className="flex items-center gap-2">
            <div className="flex-1">
              <label className="text-xs text-muted-foreground">Spend at least</label>
              <Input type="number" min={0} step={0.01} {...register(`benefit.discount.tiers.${i}.min`, { valueAsNumber: true })} />
            </div>
            <div className="flex-1">
              <label className="text-xs text-muted-foreground">{kind === "percent" ? "Save %" : "Save amount"}</label>
              <Input type="number" min={0} step={0.01} {...register(`benefit.discount.tiers.${i}.value`, { valueAsNumber: true })} />
            </div>
            <Button type="button" variant="ghost" size="icon" className="mt-5" onClick={() => remove(i)}>
              <Trash className="h-4 w-4" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => append({ min: 0, value: 0 })}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Add tier
        </Button>
      </div>
    </FormSection>
  );
}
