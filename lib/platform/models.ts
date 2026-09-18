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

const notificationSchema = new mongoose.Schema({
  // Sole multi-tenancy guard - Notification lives in the shared platform DB
  // (not a per-tenant one) because AdminUser, whose _id it references for
  // read tracking, only exists here.
  tenantSlug: { type: String, required: true, lowercase: true, trim: true, index: true },

  type: {
    type: String,
    required: true,
    enum: ["order.created", "wholesale.created", "wholesale.status_changed"],
  },

  title: { type: String, required: true },
  message: { type: String, required: true },
  // Dashboard-relative path, e.g. `/orders/<id>`.
  link: { type: String, required: true },

  // The tenant-DB document this refers to. Plain strings, not ObjectId
  // refs - Order/WholesaleRequest live in a different Mongoose connection
  // per tenant, so populate() across connections must never be attempted.
  relatedId: { type: String, required: true },
  relatedType: { type: String, required: true, enum: ["order", "wholesaleRequest"] },

  // Small structured payload for rendering without a follow-up fetch.
  data: { type: mongoose.Schema.Types.Mixed, default: {} },

  // Per-user read state. AdminUser lives in this same platform DB, so this
  // ref is safe to populate (unlike relatedId above).
  readBy: {
    type: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", required: true },
        readAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  },

  createdAt: { type: Date, default: Date.now },
});

notificationSchema.index({ tenantSlug: 1, createdAt: -1 });

const pushSubscriptionSchema = new mongoose.Schema({
  // Same scope guard as Notification - PushSubscription lives in the
  // platform DB because it references AdminUser, which is platform-only.
  tenantSlug: { type: String, required: true, lowercase: true, trim: true, index: true },
  adminUserId: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", required: true },

  // The browser's push endpoint URL - unique per browser/device, so
  // resubscribing from the same one upserts instead of duplicating.
  endpoint: { type: String, required: true, unique: true },
  keys: {
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
  },

  // Informational only - shown in a future "manage devices" list.
  userAgent: { type: String, default: "" },

  createdAt: { type: Date, default: Date.now },
});

pushSubscriptionSchema.index({ tenantSlug: 1 });

export type TenantDoc = mongoose.InferSchemaType<typeof tenantSchema> & { _id: mongoose.Types.ObjectId };
export type AdminUserDoc = mongoose.InferSchemaType<typeof adminUserSchema> & { _id: mongoose.Types.ObjectId };
export type NotificationDoc = mongoose.InferSchemaType<typeof notificationSchema> & {
  _id: mongoose.Types.ObjectId;
};
export type PushSubscriptionDoc = mongoose.InferSchemaType<typeof pushSubscriptionSchema> & {
  _id: mongoose.Types.ObjectId;
};

/** Models bound to the control-plane database. */
export async function platformModels() {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const db = await useDatabase(PLATFORM_DB_NAME);
  return {
    Tenant: db.models.Tenant || db.model("Tenant", tenantSchema),
    AdminUser: db.models.AdminUser || db.model("AdminUser", adminUserSchema),
    LoginAttempt: db.models.LoginAttempt || db.model("LoginAttempt", loginAttemptSchema),
    Notification: db.models.Notification || db.model("Notification", notificationSchema),
    PushSubscription:
      db.models.PushSubscription || db.model("PushSubscription", pushSubscriptionSchema),
  };
}
