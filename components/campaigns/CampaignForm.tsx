"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import FormSection from "@/components/layout/FormSection";
import StickyFormActions from "@/components/layout/StickyFormActions";
import { CAMPAIGN_TYPES, CampaignInputSchema, CampaignObjectSchema, TYPE_META, type CampaignInput } from "@/lib/campaigns/schema";
import SimulatorPanel from "./SimulatorPanel";
import OrderDiscountBenefit from "./form/OrderDiscountBenefit";
import ProductDiscountBenefit from "./form/ProductDiscountBenefit";
import VolumeBenefit from "./form/VolumeBenefit";
import BxgyBenefit from "./form/BxgyBenefit";
import GiftBenefit from "./form/GiftBenefit";
import TargetsSection from "./form/TargetsSection";
import DisplaySection from "./form/DisplaySection";
import CodesPanel from "./CodesPanel";
import StatsPanel from "./StatsPanel";
import type { CampaignRow } from "./types";
import type { CampaignTemplate } from "@/lib/campaigns/templates";

const selectClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground";

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildDefaults(initialData?: CampaignRow | null, template?: CampaignTemplate | null): CampaignInput {
  // Un-refined schema: this scaffold deliberately isn't a valid submission
  // yet (a template's own benefit data gets merged in below), so it must
  // not run CampaignInputSchema's type-specific superRefine checks.
  const base = CampaignObjectSchema.parse({
    type: initialData?.type ?? template?.defaults.type ?? "free_shipping",
    name: initialData?.name ?? template?.defaults.name ?? "",
    title: initialData?.title ?? template?.defaults.title ?? "",
  });
  if (initialData) {
    return {
      ...base,
      ...initialData,
      startsAt: toDatetimeLocal(initialData.startsAt as unknown as string | null),
      endsAt: toDatetimeLocal(initialData.endsAt as unknown as string | null),
    };
  }
  if (!template) return base;

  // Only the sub-keys a template actually sets are merged in — everything
  // else (including the rest of `benefit`'s other type sub-objects) keeps
  // its normal schema default, same as any hand-built campaign.
  const { benefit: templateBenefit, display: templateDisplay, ...rest } = template.defaults;
  return {
    ...base,
    ...rest,
    benefit: { ...base.benefit, ...templateBenefit },
    display: { ...base.display, ...templateDisplay },
  };
}

interface CampaignFormProps {
  initialData?: CampaignRow | null;
  template?: CampaignTemplate | null;
}

const CampaignForm: React.FC<CampaignFormProps> = ({ initialData, template }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const form = useForm<CampaignInput>({
    resolver: zodResolver(CampaignInputSchema),
    defaultValues: buildDefaults(initialData, template),
  });

  const type = form.watch("type");
  const trigger = form.watch("trigger");
  const shippingMode = form.watch("benefit.shipping.mode");
  const enabledTypes = CAMPAIGN_TYPES.filter((t) => TYPE_META[t].enabled);

  const onSubmit = async (values: CampaignInput) => {
    try {
      setLoading(true);
      const url = initialData ? `/api/campaigns/${initialData._id}` : "/api/campaigns";
      const res = await fetch(url, { method: "POST", body: JSON.stringify(values) });
      if (res.ok) {
        toast.success(`Campaign ${initialData ? "updated" : "created"}`);
        router.push("/campaigns");
        router.refresh();
      } else {
        const body = await res.json().catch(() => null);
        toast.error(body?.message || "Something went wrong! Please try again.");
      }
    } catch (err) {
      console.log("[campaigns_POST]", err);
      toast.error("Something went wrong! Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 pb-4">
        {initialData && <StatsPanel stats={initialData.stats} />}

        <FormSection title="Basics" description="Internal name, customer-facing title, and what this campaign does.">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Internal name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. First order free shipping" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customer-facing title</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Free shipping on your first order" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description (internal)</FormLabel>
                <FormControl>
                  <Textarea placeholder="Notes for your team" rows={2} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <FormControl>
                    <select className={selectClass} {...field}>
                      {CAMPAIGN_TYPES.map((t) => (
                        <option key={t} value={t} disabled={!TYPE_META[t].enabled}>
                          {TYPE_META[t].label}
                          {TYPE_META[t].enabled ? "" : " (coming soon)"}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  {enabledTypes.length < CAMPAIGN_TYPES.length && (
                    <p className="text-xs text-muted-foreground">
                      Only {enabledTypes.map((t) => TYPE_META[t].label).join(", ")} is available right now — the
                      rest are on the roadmap.
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <FormControl>
                    <select className={selectClass} {...field}>
                      <option value="draft">Draft</option>
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="archived">Archived</option>
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="trigger"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trigger</FormLabel>
                  <FormControl>
                    <select className={selectClass} {...field}>
                      <option value="automatic">Automatic</option>
                      <option value="code">Requires a code</option>
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </FormSection>

        {type === "free_shipping" && (
          <FormSection title="Benefit" description="What the customer gets.">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="benefit.shipping.mode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Shipping discount</FormLabel>
                    <FormControl>
                      <select className={selectClass} {...field}>
                        <option value="free">Free shipping</option>
                        <option value="flat">Flat amount off</option>
                        <option value="percent">Percent off</option>
                      </select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {shippingMode !== "free" && (
                <FormField
                  control={form.control}
                  name="benefit.shipping.value"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{shippingMode === "percent" ? "Percent off (0-100)" : "Amount off"}</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} step={0.01} {...field} onChange={(e) => field.onChange(Number(e.target.value))} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>
          </FormSection>
        )}
        {type === "order_discount" && <OrderDiscountBenefit />}
        {type === "product_discount" && (
          <>
            <ProductDiscountBenefit />
            <TargetsSection />
          </>
        )}
        {type === "volume" && (
          <>
            <VolumeBenefit />
            <TargetsSection />
          </>
        )}
        {type === "bxgy" && <BxgyBenefit />}
        {type === "gift" && <GiftBenefit />}

        <FormSection title="Conditions" description="Who this campaign is for and what unlocks it.">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              control={form.control}
              name="conditions.customer"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customer</FormLabel>
                  <FormControl>
                    <select className={selectClass} {...field}>
                      <option value="all">Everyone</option>
                      <option value="first_order">First order only</option>
                      <option value="returning">Returning customers only</option>
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="conditions.minSubtotal"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Minimum subtotal</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} step={0.01} {...field} onChange={(e) => field.onChange(Number(e.target.value))} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="conditions.minQuantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Minimum quantity</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} step={1} {...field} onChange={(e) => field.onChange(Number(e.target.value))} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </FormSection>

        <FormSection title="Limits" description="0 means unlimited.">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="limits.totalUses"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Total uses across all customers</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} step={1} {...field} onChange={(e) => field.onChange(Number(e.target.value))} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="limits.perCustomer"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Uses per customer</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} step={1} {...field} onChange={(e) => field.onChange(Number(e.target.value))} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </FormSection>

        <FormSection
          title="Combine with other campaigns"
          description="When off, this campaign's class won't stack with another already-applied campaign of that class."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {(["product", "order", "shipping"] as const).map((cls) => (
              <FormField
                key={cls}
                control={form.control}
                name={`combinesWith.${cls}`}
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border border-border p-3">
                    <FormLabel className="capitalize">{cls} discounts</FormLabel>
                    <FormControl>
                      <input
                        type="checkbox"
                        checked={field.value}
                        onChange={(e) => field.onChange(e.target.checked)}
                        className="h-4 w-4"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            ))}
          </div>
        </FormSection>

        <FormSection title="Schedule & priority" description="Leave start/end blank to run indefinitely once active.">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              control={form.control}
              name="startsAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Starts (your browser&apos;s time)</FormLabel>
                  <FormControl>
                    <Input type="datetime-local" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="endsAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ends (your browser&apos;s time)</FormLabel>
                  <FormControl>
                    <Input type="datetime-local" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Priority</FormLabel>
                  <FormControl>
                    <Input type="number" step={1} {...field} onChange={(e) => field.onChange(Number(e.target.value))} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">Higher priority is tried first when several campaigns could apply.</p>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </FormSection>

        <DisplaySection />

        {trigger === "code" && (
          initialData?._id ? (
            <CodesPanel campaignId={initialData._id} />
          ) : (
            <FormSection title="Codes" description="Save this campaign first to generate or add codes.">
              <p className="text-sm text-muted-foreground">Codes attach to a saved campaign — click Save, then come back to this tab.</p>
            </FormSection>
          )
        )}

        <SimulatorPanel campaignId={initialData?._id} getCampaignInput={() => form.getValues()} />

        <StickyFormActions>
          <Button type="button" variant="outline" onClick={() => router.push("/campaigns")} className="w-full sm:w-auto">
            Discard
          </Button>
          <Button type="submit" className="w-full bg-slate-900 text-white sm:w-auto" disabled={loading}>
            {loading ? "Saving..." : "Save"}
          </Button>
        </StickyFormActions>
      </form>
    </Form>
  );
};

export default CampaignForm;
