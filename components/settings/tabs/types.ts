import type { StoreConfig } from "@/lib/store-config";

/** The editable shape of the Settings page: scalars plus the config blocks. */
export type StoreSettings = StoreConfig & {
  bannerMessage: string;
  showBanner: boolean;
  expectedShipDateDefault: string;
  siteRating: number;
  siteReviewCount: number;
  manualPaymentInstructions: string;
  pantryClubPlanName: string;
  pantryClubPrice: number;
  isStripeConfigured?: boolean;
};

export type TabProps = {
  settings: StoreSettings;
  update: (patch: Partial<StoreSettings>) => void;
};

/** Presets for the allowed-countries picker; stores can still type their own. */
export const COUNTRY_PRESETS: Record<string, string[]> = {
  "North America": ["CA", "US"],
  "Canada only": ["CA"],
  "European Union + UK": [
    "DE", "AT", "CH", "FR", "IT", "ES", "NL", "BE",
    "PL", "CZ", "DK", "SE", "NO", "FI", "IE", "PT", "GB",
  ],
  "Germany only": ["DE"],
  Pakistan: ["PK"],
  "South Asia": ["PK", "IN", "BD", "LK"],
};
