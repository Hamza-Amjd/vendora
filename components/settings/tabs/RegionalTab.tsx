"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";

import { Input } from "@/components/ui/input";
import {
  CURRENCY_META,
  currencyMeta,
  formatMoney,
  formatStoreDate,
  getLocalesForCurrency,
  isValidLocale,
} from "@/lib/currency";
import { Callout, Field, Section } from "./ui";
import type { TabProps } from "./types";

const CURRENCY_CODES = Object.keys(CURRENCY_META);

const RegionalTab = ({ settings, update }: TabProps) => {
  const { region } = settings;
  const meta = currencyMeta(region.currency);
  const stripeUnsupported = !meta.stripeSupported && settings.checkoutMethod === "stripe";

  const availableLocales = getLocalesForCurrency(region.currency);
  const isPreset = availableLocales.some((opt) => opt.value === region.locale);
  const [customMode, setCustomMode] = useState(!isPreset);

  const setRegion = (patch: Partial<typeof region>) =>
    update({ region: { ...region, ...patch } });

  return (
    <div className="space-y-4">
      <Section
        title="Currency & locale"
        description="Sets the currency Stripe charges in, and how every amount and date is formatted across the dashboard, the storefront and your emails."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Currency" htmlFor="currency">
            <select
              id="currency"
              value={region.currency}
              onChange={(e) => {
                const currency = e.target.value;
                const nextMeta = currencyMeta(currency);
                setRegion({
                  currency,
                  locale: nextMeta.defaultLocale,
                });
                setCustomMode(false);
              }}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {CURRENCY_CODES.map((code) => (
                <option key={code} value={code}>
                  {code} — {CURRENCY_META[code].label}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Locale"
            htmlFor="locale-select"
            hint="Number and date formatting."
          >
            <select
              id="locale-select"
              value={customMode || !isPreset ? "custom" : region.locale}
              onChange={(e) => {
                if (e.target.value === "custom") {
                  setCustomMode(true);
                } else {
                  setCustomMode(false);
                  setRegion({ locale: e.target.value });
                }
              }}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {availableLocales.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              <option value="custom">Custom locale tag...</option>
            </select>

            {(customMode || !isPreset) && (
              <div className="mt-2 space-y-1">
                <Input
                  id="locale-custom"
                  value={region.locale}
                  placeholder={meta.defaultLocale}
                  onChange={(e) => setRegion({ locale: e.target.value })}
                />
                {!isValidLocale(region.locale) && region.locale.length > 0 && (
                  <p className="text-xs text-amber-600">
                    Invalid language tag. Preview will fallback safely until a valid tag is entered.
                  </p>
                )}
              </div>
            )}
          </Field>

          <Field
            label="Country"
            htmlFor="country"
            hint="Where the business operates."
          >
            <Input
              id="country"
              value={region.country}
              maxLength={2}
              placeholder="CA"
              onChange={(e) => setRegion({ country: e.target.value.toUpperCase() })}
            />
          </Field>
        </div>

        <div className="rounded-xl border border-border bg-muted p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Preview</p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <span className="text-lg font-semibold text-foreground">
              {formatMoney(1234.5, region)}
            </span>
            <span className="text-sm text-muted-foreground">{formatMoney(9.99, region)}</span>
            <span className="text-sm text-muted-foreground">
              {formatStoreDate(new Date(), region.locale)}
            </span>
          </div>
          {meta.decimals === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {region.currency} has no minor units — amounts are whole numbers.
            </p>
          ) : null}
        </div>
      </Section>

      {stripeUnsupported ? (
        <Callout tone="warning">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Stripe cannot settle in {region.currency}
          </p>
          <p className="mt-1">
            Stripe does not onboard accounts in this region, so card checkout will fail.
            Switch the payment method to <strong>E-Transfer / Bank</strong> on the Payments
            tab and collect payment manually — orders and Pantry Club subscriptions both
            support that flow.
          </p>
          <button
            type="button"
            onClick={() => update({ checkoutMethod: "manual" })}
            className="mt-3 inline-flex items-center rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-amber-700 transition"
          >
            Switch checkout to E-Transfer / Bank now
          </button>
        </Callout>
      ) : null}

      <Callout>
        Changing the currency does not convert existing prices. Product prices, order
        totals and the Pantry Club price are stored as plain numbers and will simply be
        displayed in the new currency — review your catalogue after switching.
      </Callout>
    </div>
  );
};

export default RegionalTab;
