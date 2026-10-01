"use client";

import { useFieldArray, useFormContext } from "react-hook-form";
import { Plus, Trash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FormSection from "@/components/layout/FormSection";
import type { CampaignInput } from "@/lib/campaigns/schema";

const selectClass = "flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground";

/** volume: "buy 3+ save 10%, buy 5+ save 20%" — the highest reached tier discounts every matching unit. */
export default function VolumeBenefit() {
  const { control, register } = useFormContext<CampaignInput>();
  const { fields, append, remove } = useFieldArray({ control, name: "benefit.volume.tiers" });

  return (
    <FormSection title="Benefit" description="Quantity tiers — the best one reached applies to every matching unit.">
      <div className="space-y-2">
        {fields.map((field, i) => (
          <div key={field.id} className="flex items-center gap-2">
            <div className="flex-1">
              <label className="text-xs text-muted-foreground">Buy at least</label>
              <Input type="number" min={1} step={1} {...register(`benefit.volume.tiers.${i}.minQty`, { valueAsNumber: true })} />
            </div>
            <div className="w-32">
              <label className="text-xs text-muted-foreground">Type</label>
              <select className={selectClass} {...register(`benefit.volume.tiers.${i}.kind`)}>
                <option value="percent">% off</option>
                <option value="fixed">$ off</option>
              </select>
            </div>
            <div className="flex-1">
              <label className="text-xs text-muted-foreground">Value</label>
              <Input type="number" min={0} step={0.01} {...register(`benefit.volume.tiers.${i}.value`, { valueAsNumber: true })} />
            </div>
            <Button type="button" variant="ghost" size="icon" className="mt-5" onClick={() => remove(i)}>
              <Trash className="h-4 w-4" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => append({ minQty: 1, kind: "percent", value: 10 })}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Add tier
        </Button>
      </div>
    </FormSection>
  );
}
