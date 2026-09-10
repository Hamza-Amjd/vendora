export type AdminRole = "owner" | "staff" | "superadmin";
export type AdminStatus = "active" | "disabled";

export type AdminRow = {
  id: string;
  username: string;
  displayName: string;
  tenantSlug: string;
  storeName: string;
  role: AdminRole;
  status: AdminStatus;
  lastLoginAt: string | null;
  createdAt: string;
};

export type StoreOption = {
  slug: string;
  name: string;
  status: "active" | "suspended";
};

export type StoreDetail = {
  slug: string;
  name: string;
  status: "active" | "suspended";
  dbName: string;
  storeUrl?: string;
  branding?: {
    displayName?: string;
    logoUrl?: string;
    primaryColor?: string;
    slogan?: string;
  };
  features?: {
    wholesale?: boolean;
    pantryClub?: boolean;
    subscriptions?: boolean;
    leads?: boolean;
    coupons?: boolean;
    mixAndMatch?: boolean;
    bundles?: boolean;
  };
  adminCount?: number;
  createdAt?: string;
};

export type SystemHealthInfo = {
  environment: string;
  productionDbOverrideInDev: boolean;
  platformDb: string;
  legacyDbFallback: string | null;
  mongo: { readyState: string };
  signedInAs: string;
  role: string;
};

export const ALL_STORES_SLUG = "*";

