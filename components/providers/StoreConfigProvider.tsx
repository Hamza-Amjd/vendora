"use client";

import { createContext, useContext, useMemo } from "react";

import {
  DEFAULT_REGION,
  currencySymbol,
  formatMoney,
  formatStoreDate,
  type Region,
} from "@/lib/currency";

type StoreClientConfig = {
  region: Region;
  /** Optional product fields this store shows; empty means all of them. */
  productFields: string[];
};

const StoreConfigContext = createContext<StoreClientConfig>({
  region: DEFAULT_REGION,
  productFields: [],
});

export const StoreConfigProvider = ({
  region,
  productFields = [],
  children,
}: {
  region: Region;
  productFields?: string[];
  children: React.ReactNode;
}) => {
  const value = useMemo(() => ({ region, productFields }), [region, productFields]);
  return <StoreConfigContext.Provider value={value}>{children}</StoreConfigContext.Provider>;
};

export const useStoreConfig = () => useContext(StoreConfigContext);

export const useStoreRegion = () => useContext(StoreConfigContext).region;

/**
 * Money and date formatters bound to the signed-in store's currency and locale.
 *
 * Replaces the per-file `new Intl.NumberFormat("en-CA", ...)` helpers that used
 * to be copy-pasted across the dashboard.
 */
export function useMoney() {
  const region = useStoreRegion();

  return useMemo(
    () => ({
      region,
      money: (amount: number | null | undefined, options?: { fractionDigits?: number }) =>
        formatMoney(amount, region, options),
      date: (value: Date | string | number | null | undefined, options?: Intl.DateTimeFormatOptions) =>
        formatStoreDate(value, region.locale, options),
      symbol: currencySymbol(region),
    }),
    [region]
  );
}
