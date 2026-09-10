import mongoose from "mongoose";

import { useDatabase } from "./connection";

export const PLATFORM_DB_NAME = process.env.PLATFORM_DB_NAME || "platform";

/** Superadmin sentinel: an account scoped to every tenant. */
export const ALL_TENANTS = "*";

const tenantSchema = new mongoose.Schema(
  {
    // Public identity used in storefront API URLs: /api/t/<slug>/products
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true },
    status: { type: String, enum: ["active", "suspended"], default: "active" },

    // Explicit mapping - existing database names are inconsistent and must not
    // be derived from the slug.
    dbName: { type: String, required: true },
    dbNameDev: { type: String, default: "" },

    branding: {
      displayName: { type: String, default: "" },
      logoUrl: { type: String, default: "" },
      faviconUrl: { type: String, default: "" },
      primaryColor: { type: String, default: "#0f172a" },
      headerTextColor: { type: String, default: "#ffffff" },
      slogan: { type: String, default: "" },
    },

    storeUrl: { type: String, default: "" },
    // Origins allowed to call this tenant's storefront API.
    allowedOrigins: { type: [String], default: [] },

    cloudinary: {
      cloudName: { type: String, default: "" },
      uploadPreset: { type: String, default: "" },
    },

    // Every value here is AES-256-GCM encrypted at rest (see lib/platform/crypto).
    secrets: {
      stripeSecretKey: { type: String, default: "" },
      stripePublishableKey: { type: String, default: "" },
      stripeWebhookSecret: { type: String, default: "" },
      smtpHost: { type: String, default: "" },
      smtpPort: { type: String, default: "" },
      smtpUser: { type: String, default: "" },
      smtpPass: { type: String, default: "" },
    },

    features: {
      wholesale: { type: Boolean, default: true },
      pantryClub: { type: Boolean, default: true },
      subscriptions: { type: Boolean, default: true },
      leads: { type: Boolean, default: true },
      coupons: { type: Boolean, default: true },
      mixAndMatch: { type: Boolean, default: true },
      bundles: { type: Boolean, default: true },
    },

    // Development profile. Anything set here replaces the production value
    // when the process runs in development; see resolveTenantProfile().
    dev: {
      dbName: { type: String, default: "" },
      storeUrl: { type: String, default: "" },
      allowedOrigins: { type: [String], default: [] },
      cloudinary: {
        cloudName: { type: String, default: "" },
        uploadPreset: { type: String, default: "" },
      },
      // Test-mode keys. These never fall back to the production secrets - an
      // unset value stays empty so a dev run cannot charge a live card or send
      // mail from the real account.
      secrets: {
        stripeSecretKey: { type: String, default: "" },
        stripePublishableKey: { type: String, default: "" },
        stripeWebhookSecret: { type: String, default: "" },
        smtpHost: { type: String, default: "" },
        smtpPort: { type: String, default: "" },
        smtpUser: { type: String, default: "" },
        smtpPass: { type: String, default: "" },
      },
    },
    // Drives which optional Product fields the admin form renders.
    productFields: { type: [String], default: [] },

    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { minimize: false }
);

const adminUserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  // Tenant slug this account signs into, or ALL_TENANTS for a superadmin.
  tenantSlug: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: ["owner", "staff", "superadmin"], default: "owner" },
  status: { type: String, enum: ["active", "disabled"], default: "active" },
  displayName: { type: String, default: "" },
  lastLoginAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
});

const loginAttemptSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  windowStart: { type: Date, default: Date.now },
  lockedUntil: { type: Date, default: null },
  // TTL sweep - documents disappear an hour after their last write.
  expiresAt: { type: Date, default: () => new Date(Date.now() + 60 * 60 * 1000), expires: 0 },
});

export type TenantDoc = mongoose.InferSchemaType<typeof tenantSchema> & { _id: mongoose.Types.ObjectId };
export type AdminUserDoc = mongoose.InferSchemaType<typeof adminUserSchema> & { _id: mongoose.Types.ObjectId };

/** Models bound to the control-plane database. */
export async function platformModels() {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const db = await useDatabase(PLATFORM_DB_NAME);
  return {
    Tenant: db.models.Tenant || db.model("Tenant", tenantSchema),
    AdminUser: db.models.AdminUser || db.model("AdminUser", adminUserSchema),
    LoginAttempt: db.models.LoginAttempt || db.model("LoginAttempt", loginAttemptSchema),
  };
}
