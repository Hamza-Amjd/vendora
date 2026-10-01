import type mongoose from "mongoose";

import { useDatabase } from "./platform/connection";
import { requireTenant, tenantDbName } from "./platform/tenants";
import type { TenantDoc } from "./platform/models";

import { campaignSchema } from "./models/Campaign";
import { campaignCodeSchema } from "./models/CampaignCode";
import { categorySchema } from "./models/Category";
import { collectionSchema } from "./models/Collection";
import { customerSchema } from "./models/Customer";
import { leadSchema } from "./models/Lead";
import { orderSchema } from "./models/Order";
import { ProductSchema } from "./models/Product";
import { savedCouponSchema } from "./models/SavedCoupon";
import { SettingSchema } from "./models/Setting";
import { subscriptionSchema } from "./models/Subscription";
import { wholesaleRequestSchema } from "./models/WholesaleRequest";

/**
 * Bind every model to one tenant's database.
 *
 * `db.model(...)` is memoised per connection by Mongoose, so repeated calls on a
 * warm instance are map lookups rather than schema compilation.
 */
export function tenantModels(db: mongoose.Connection) {
  return {
    Campaign: db.models.Campaign || db.model("Campaign", campaignSchema),
    CampaignCode: db.models.CampaignCode || db.model("CampaignCode", campaignCodeSchema),
    Category: db.models.Category || db.model("Category", categorySchema),
    Collection: db.models.Collection || db.model("Collection", collectionSchema),
    Customer: db.models.Customer || db.model("Customer", customerSchema),
    Lead: db.models.Lead || db.model("Lead", leadSchema),
    Order: db.models.Order || db.model("Order", orderSchema),
    Product: db.models.Product || db.model("Product", ProductSchema),
    SavedCoupon: db.models.SavedCoupon || db.model("SavedCoupon", savedCouponSchema),
    Setting: db.models.Setting || db.model("Setting", SettingSchema),
    Subscription: db.models.Subscription || db.model("Subscription", subscriptionSchema),
    WholesaleRequest: db.models.WholesaleRequest || db.model("WholesaleRequest", wholesaleRequestSchema),
  };
}

export type TenantModels = ReturnType<typeof tenantModels>;

/** Open (or reuse) a tenant's database over the shared connection pool. */
export async function getTenantDb(tenant: TenantDoc): Promise<mongoose.Connection> {
  return useDatabase(tenantDbName(tenant));
}

/** The usual entry point: slug in, tenant document plus bound models out. */
export async function forTenant(slug: string): Promise<{ tenant: TenantDoc; db: mongoose.Connection; models: TenantModels }> {
  const tenant = await requireTenant(slug);
  const db = await getTenantDb(tenant);
  return { tenant, db, models: tenantModels(db) };
}
