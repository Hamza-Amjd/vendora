"use client";

import { useFormContext } from "react-hook-form";

import MultiText from "@/components/custom ui/MultiText";
import { ToggleRow } from "@/components/settings/tabs/ui";
import type { CampaignInput } from "@/lib/campaigns/schema";

/**
 * Edits a `Targets` sub-object (conditions.targets, or benefit.bxgy.buy /
 * .get) by dot-path. No live product/collection search yet — IDs are typed
 * in directly, matching how SimulatorPanel already asks for them; a picker
 * can replace this input without changing the field shape later.
 */
export default function TargetPicker({ name, label }: { name: string; label: string }) {
  const { watch, setValue } = useFormContext<CampaignInput>();
  const path = (suffix: string) => `${name}.${suffix}` as any;

  const all: boolean = watch(path("all"));
  const productIds: string[] = watch(path("productIds")) || [];
  const collectionIds: string[] = watch(path("collectionIds")) || [];
  const categories: string[] = watch(path("categories")) || [];
  const excludeProductIds: string[] = watch(path("excludeProductIds")) || [];

  const addTo = (field: string, list: string[], value: string) => {
    const v = value.trim();
    if (!v || list.includes(v)) return;
    setValue(path(field), [...list, v], { shouldDirty: true });
  };
  const removeFrom = (field: string, list: string[], value: string) => {
    setValue(path(field), list.filter((v) => v !== value), { shouldDirty: true });
  };

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <p className="text-sm font-medium text-foreground">{label}</p>
      <ToggleRow label="All products" checked={all} onChange={(v) => setValue(path("all"), v, { shouldDirty: true })} />
      {!all && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-foreground">Product IDs</label>
            <div className="mt-1">
              <MultiText placeholder="Paste a product ID, press Enter" value={productIds} onChange={(v) => addTo("productIds", productIds, v)} onRemove={(v) => removeFrom("productIds", productIds, v)} />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-foreground">Collection IDs</label>
            <div className="mt-1">
              <MultiText placeholder="Paste a collection ID, press Enter" value={collectionIds} onChange={(v) => addTo("collectionIds", collectionIds, v)} onRemove={(v) => removeFrom("collectionIds", collectionIds, v)} />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-foreground">Categories</label>
            <div className="mt-1">
              <MultiText placeholder="Category name, press Enter" value={categories} onChange={(v) => addTo("categories", categories, v)} onRemove={(v) => removeFrom("categories", categories, v)} />
            </div>
          </div>
        </div>
      )}
      <div>
        <label className="text-xs font-medium text-foreground">Always exclude these product IDs</label>
        <div className="mt-1">
          <MultiText placeholder="Paste a product ID, press Enter" value={excludeProductIds} onChange={(v) => addTo("excludeProductIds", excludeProductIds, v)} onRemove={(v) => removeFrom("excludeProductIds", excludeProductIds, v)} />
        </div>
      </div>
    </div>
  );
}
