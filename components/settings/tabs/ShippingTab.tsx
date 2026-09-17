"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/currency";
import { DEFAULT_SHIPPING_RATE, type ShippingRate } from "@/lib/store-config";
import { Callout, Field, Section, ToggleRow } from "./ui";
import { COUNTRY_PRESETS, type TabProps } from "./types";

const parseCountries = (value: string) =>
  value
    .split(/[,\s]+/)
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);

const ShippingTab = ({ settings, update }: TabProps) => {
  const { shipping, checkout, region } = settings;

  const setShipping = (patch: Partial<typeof shipping>) =>
    update({ shipping: { ...shipping, ...patch } });

  const setRate = (index: number, patch: Partial<ShippingRate>) =>
    setShipping({
      rates: shipping.rates.map((r, i) => (i === index ? { ...r, ...patch } : r)),
    });

  return (
    <div className="space-y-4">
      <Section
        title="Shipping destinations"
        description="Countries Stripe will accept a shipping address for. A customer outside this list cannot complete checkout."
      >
        <Field
          label="Allowed countries"
          htmlFor="allowedCountries"
          hint="Two-letter ISO codes, comma separated."
        >
          <Input
            id="allowedCountries"
            value={checkout.allowedCountries.join(", ")}
            placeholder="CA, US"
            onChange={(e) =>
              update({
                checkout: { ...checkout, allowedCountries: parseCountries(e.target.value) },
              })
            }
          />
        </Field>

        <div className="flex flex-wrap gap-2">
          {Object.entries(COUNTRY_PRESETS).map(([label, codes]) => (
            <button
              key={label}
              type="button"
              onClick={() => update({ checkout: { ...checkout, allowedCountries: codes } })}
              className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-muted-foreground/50 hover:text-foreground"
            >
              {label}
            </button>
          ))}
        </div>

        {checkout.allowedCountries.length === 0 ? (
          <Callout tone="warning">
            No countries selected — checkout will fail. Add at least one.
          </Callout>
        ) : null}
      </Section>

      <Section
        title="Shipping rates"
        description="Offered as options on the Stripe Checkout page."
      >
        <ToggleRow
          label="Charge for shipping"
          hint="Turn off to omit shipping options entirely."
          checked={shipping.enabled}
          onChange={(enabled) => setShipping({ enabled })}
        />

        {shipping.enabled ? (
          <>
            <Field
              label={`Free shipping above (${region.currency})`}
              htmlFor="freeShippingThreshold"
              hint={
                shipping.freeShippingThreshold > 0
                  ? `Orders of ${formatMoney(shipping.freeShippingThreshold, region)} or more ship free.`
                  : "0 disables free shipping."
              }
            >
              <Input
                id="freeShippingThreshold"
                type="number"
                min={0}
                step={0.01}
                value={shipping.freeShippingThreshold}
                onChange={(e) =>
                  setShipping({ freeShippingThreshold: Number(e.target.value) })
                }
              />
            </Field>

            <div className="space-y-3">
              {shipping.rates.map((rate, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-border bg-muted/60 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Rate {index + 1}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setShipping({ rates: shipping.rates.filter((_, i) => i !== index) })
                      }
                      className="text-muted-foreground transition-colors hover:text-destructive"
                      aria-label={`Remove rate ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field label="Label shown to customer">
                      <Input
                        value={rate.label}
                        placeholder="Standard Shipping"
                        onChange={(e) => setRate(index, { label: e.target.value })}
                      />
                    </Field>
                    <Field label={`Amount (${region.currency})`}>
                      <Input
                        type="number"
                        min={0}
                        step={0.01}
                        value={rate.amount}
                        onChange={(e) => setRate(index, { amount: Number(e.target.value) })}
                      />
                    </Field>
                    <Field label="Delivery estimate (business days)">
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={0}
                          value={rate.minDeliveryDays}
                          onChange={(e) =>
                            setRate(index, { minDeliveryDays: Number(e.target.value) })
                          }
                        />
                        <span className="text-sm text-muted-foreground">to</span>
                        <Input
                          type="number"
                          min={0}
                          value={rate.maxDeliveryDays}
                          onChange={(e) =>
                            setRate(index, { maxDeliveryDays: Number(e.target.value) })
                          }
                        />
                      </div>
                    </Field>
                    <Field
                      label="Limit to countries"
                      hint="Blank means every allowed country."
                    >
                      <Input
                        value={rate.countries.join(", ")}
                        placeholder="Any"
                        onChange={(e) =>
                          setRate(index, { countries: parseCountries(e.target.value) })
                        }
                      />
                    </Field>
                  </div>

                  <p className="mt-3 text-xs text-muted-foreground">
                    Shows as <strong>{rate.label || "Untitled"}</strong> —{" "}
                    {rate.amount > 0 ? formatMoney(rate.amount, region) : "Free"}, arriving in{" "}
                    {rate.minDeliveryDays}–{rate.maxDeliveryDays} business days.
                  </p>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setShipping({ rates: [...shipping.rates, { ...DEFAULT_SHIPPING_RATE }] })
                }
              >
                <Plus className="mr-2 h-4 w-4" />
                Add rate
              </Button>

              {shipping.rates.length === 0 ? (
                <Callout tone="warning">
                  No rates configured — checkout will not offer shipping, and customers will
                  not be charged for it.
                </Callout>
              ) : null}
            </div>

            <Callout>
              Every rate is shown to every customer. Stripe cannot pick a rate based on the
              buyer&apos;s address when rates are defined here, so the country limit above
              only filters against your allowed-countries list.
            </Callout>
          </>
        ) : null}
      </Section>
    </div>
  );
};

export default ShippingTab;
