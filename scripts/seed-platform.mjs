/**
 * Registers a store in the platform registry and creates its admin login.
 *
 *   bun --env-file=.env scripts/seed-platform.mjs \
 *     --slug trulydidas --name "Truly Didas" --db khati-ghee-admin \
 *     --db-dev khati-ghee-admin-dev \
 *     --store-url https://trulydidas.com \
 *     --username didas --password 'choose-a-strong-one' \
 *     --from-env
 *
 * --from-env copies the STRIPE, SMTP and CLOUDINARY values out of the current .env
 * and stores them encrypted on the tenant document.
 *
 * Dev profile (optional) - anything unset falls back safely:
 *   --dev-db <name>              defaults to "<db>-dev" at runtime
 *   --dev-store-url <url>        e.g. http://localhost:5173
 *   --dev-stripe-secret <key>    sk_test_...
 *   --dev-stripe-publishable <key>
 *
 * Dev secrets never fall back to production values: an unset dev Stripe key
 * stays empty so a dev run cannot charge a live card.
 *
 * Re-running with the same --slug updates that tenant instead of duplicating it.
 */
import { createCipheriv, randomBytes, scryptSync, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import fs from "node:fs";
import mongoose from "mongoose";

const scrypt = promisify(scryptCb);

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith("--")) {
    const key = a.slice(2);
    const next = process.argv[i + 1];
    if (!next || next.startsWith("--")) args[key] = true;
    else { args[key] = next; i++; }
  }
}

const uri = process.env.MONGODB_URL;
const encKey = process.env.PLATFORM_ENC_KEY;
const platformDb = process.env.PLATFORM_DB_NAME || "platform";

function fail(msg) { console.error(`\n  ${msg}\n`); process.exit(1); }

if (!uri) fail("MONGODB_URL is missing");
if (!encKey) fail("PLATFORM_ENC_KEY is missing - generate one with:\n  node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"");
if (!args.slug) fail("--slug is required");
if (!args.db) fail("--db is required (the existing MongoDB database name for this store)");

function key() {
  if (/^[0-9a-f]{64}$/i.test(encKey)) return Buffer.from(encKey, "hex");
  if (encKey.length < 16) fail("PLATFORM_ENC_KEY must be at least 16 characters");
  return scryptSync(encKey, "store-admin-platform-v1", 32);
}

function encrypt(plain) {
  if (!plain) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return ["s1", salt.toString("base64url"), derived.toString("base64url")].join(".");
}


/** Minimal .env parser - used by --secrets-from. */
function parseEnvFile(path) {
  if (!fs.existsSync(path)) fail(`--secrets-from: no such file: ${path}`);
  const out = {};
  for (const line of fs.readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

/**
 * Where this store's production secrets come from:
 *   --secrets-from <file>  another admin repo's .env (each client has one)
 *   --from-env             the .env this script was launched with
 *   explicit flags         --stripe-secret, --smtp-host, ...
 */
function resolveSecretSource() {
  if (args["secrets-from"]) return parseEnvFile(String(args["secrets-from"]));
  if (args["from-env"]) return process.env;
  return null;
}

const slug = String(args.slug).toLowerCase().trim();

const src = resolveSecretSource();
const pick = (flag, ...envKeys) => {
  if (args[flag] && args[flag] !== true) return String(args[flag]);
  if (!src) return "";
  for (const k of envKeys) if (src[k]) return src[k];
  return "";
};

const secrets = {
  stripeSecretKey: encrypt(pick("stripe-secret", "STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_SECRET_KEY")),
  stripePublishableKey: encrypt(pick("stripe-publishable", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "STRIPE_PUBLISHABLE_KEY")),
  stripeWebhookSecret: encrypt(pick("stripe-webhook", "STRIPE_WEBHOOK_SECRET")),
  smtpHost: encrypt(pick("smtp-host", "SMTP_HOST")),
  smtpPort: encrypt(pick("smtp-port", "SMTP_PORT")),
  smtpUser: encrypt(pick("smtp-user", "SMTP_USER")),
  smtpPass: encrypt(pick("smtp-pass", "SMTP_PASS")),
};

const hasAnySecret = Object.values(secrets).some(Boolean);

const storeUrl = (args["store-url"] && args["store-url"] !== true)
  ? String(args["store-url"])
  : (src?.ECOMMERCE_STORE_URL || "");

await mongoose.connect(uri, { dbName: platformDb });
const db = mongoose.connection;

const tenantUpdate = {
  slug,
  name: args.name || slug,
  dbName: args.db,
  dbNameDev: args["db-dev"] || "",
  status: "active",
  storeUrl,
  updatedAt: new Date(),
};
if (storeUrl) tenantUpdate.allowedOrigins = [storeUrl.replace(/\/$/, "")];
if (hasAnySecret) tenantUpdate.secrets = secrets;
const cloudName = pick("cloudinary-cloud", "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME");
if (cloudName) {
  tenantUpdate.cloudinary = {
    cloudName,
    uploadPreset: pick("cloudinary-preset", "CLOUDINARY_UPLOAD_PRESET", "VITE_CLOUDINARY_UPLOAD_PRESET"),
  };
}

const devStoreUrl = args["dev-store-url"] || "";
if (args["dev-db"] || devStoreUrl || args["dev-stripe-secret"] || args["dev-stripe-publishable"]) {
  tenantUpdate.dev = {
    dbName: args["dev-db"] || "",
    storeUrl: devStoreUrl,
    allowedOrigins: devStoreUrl ? [devStoreUrl.replace(new RegExp("/$"), "")] : [],
    cloudinary: { cloudName: "", uploadPreset: "" },
    secrets: {
      stripeSecretKey: encrypt(args["dev-stripe-secret"] || ""),
      stripePublishableKey: encrypt(args["dev-stripe-publishable"] || ""),
      stripeWebhookSecret: "",
      smtpHost: "", smtpPort: "", smtpUser: "", smtpPass: "",
    },
  };
}

const existing = await db.collection("tenants").findOne({ slug });
if (!existing?.branding) {
  tenantUpdate.branding = {
    displayName: args.name || slug,
    logoUrl: "",
    faviconUrl: "",
    primaryColor: "#0f172a",
  };
}
await db.collection("tenants").updateOne(
  { slug },
  { $set: tenantUpdate, $setOnInsert: { createdAt: new Date() } },
  { upsert: true }
);
console.log(`${existing ? "Updated" : "Created"} tenant "${slug}" -> db "${args.db}"`);
console.log(`  dev db: ${tenantUpdate.dev?.dbName || args.db + "-dev (derived)"}`);

if (args.username && args.password) {
  const username = String(args.username).toLowerCase().trim();
  const passwordHash = await hashPassword(String(args.password));
  const had = await db.collection("adminusers").findOne({ username });
  await db.collection("adminusers").updateOne(
    { username },
    {
      $set: { username, passwordHash, tenantSlug: slug, role: args.role || "owner", status: "active" },
      $setOnInsert: { createdAt: new Date(), lastLoginAt: null },
    },
    { upsert: true }
  );
  console.log(`${had ? "Updated" : "Created"} admin user "${username}" for tenant "${slug}"`);
} else {
  console.log("No --username/--password given; skipped admin user creation");
}

if (!hasAnySecret) {
  console.log("  no payment/mail secrets set - add them with --secrets-from or --stripe-secret etc.");
}

await db.collection("tenants").createIndex({ slug: 1 }, { unique: true });
await db.collection("adminusers").createIndex({ username: 1 }, { unique: true });

await mongoose.disconnect();
console.log("Done.");
