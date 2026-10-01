"use client";

import { useFormContext } from "react-hook-form";

import { Input } from "@/components/ui/input";
import FormSection from "@/components/layout/FormSection";
import type { CampaignInput } from "@/lib/campaigns/schema";
import TargetPicker from "./TargetPicker";

const selectClass = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground";

/** bxgy: buy N of one set, get M of another set discounted — the cheapest eligible "get" units are the ones discounted. */
export default function BxgyBenefit() {
  const { register, watch } = useFormContext<CampaignInput>();
  const kind = watch("benefit.bxgy.kind");

  return (
    <FormSection title="Benefit" description="Buy N, get M discounted. The lowest-priced eligible items are the ones discounted — the standard, merchant-friendly reading.">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-sm font-medium text-foreground">Customer buys</label>
          <Input type="number" min={1} step={1} className="mt-1.5" {...register("benefit.bxgy.buyQty", { valueAsNumber: true })} />
        </div>
        <div>
          <label className="text-sm font-medium text-foreground">Customer gets</label>
          <Input type="number" min={1} step={1} className="mt-1.5" {...register("benefit.bxgy.getQty", { valueAsNumber: true })} />
        </div>
      </div>
      <TargetPicker name="benefit.bxgy.buy" label="Buy from" />
      <TargetPicker name="benefit.bxgy.get" label="Discount from" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="text-sm font-medium text-foreground">Discount type</label>
          <select className={`${selectClass} mt-1.5`} {...register("benefit.bxgy.kind")}>
            <option value="percent">Percent off</option>
            <option value="fixed">Fixed amount off</option>
          </select>
        </div>
        <div>
          <label className="text-sm font-medium text-foreground">{kind === "percent" ? "Percent off (100 = free)" : "Amount off"}</label>
          <Input type="number" min={0} step={0.01} className="mt-1.5" {...register("benefit.bxgy.value", { valueAsNumber: true })} />
        </div>
        <div>
          <label className="text-sm font-medium text-foreground">Max uses per order (0 = unlimited)</label>
          <Input type="number" min={0} step={1} className="mt-1.5" {...register("benefit.bxgy.maxApplications", { valueAsNumber: true })} />
        </div>
      </div>
    </FormSection>
  );
}
