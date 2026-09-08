/**
 * Map a pasted .env (Vercel/Railway style) onto this store's credential fields.
 * Aliases match scripts/seed-platform.mjs so a client .env imports the same way.
 */

export const SECRET_ALIASES: Record<string, readonly string[]> = {
  stripeSecretKey: ["STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_SECRET_KEY"],
  stripePublishableKey: ["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "STRIPE_PUBLISHABLE_KEY"],
  stripeWebhookSecret: ["STRIPE_WEBHOOK_SECRET"],
  smtpHost: ["SMTP_HOST"],
  smtpPort: ["SMTP_PORT"],
  smtpUser: ["SMTP_USER"],
  smtpPass: ["SMTP_PASS"],
};

export const CLOUDINARY_ALIASES = {
  cloudName: ["NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "CLOUDINARY_CLOUD_NAME", "VITE_CLOUDINARY_CLOUD_NAME"],
  uploadPreset: ["CLOUDINARY_UPLOAD_PRESET", "VITE_CLOUDINARY_UPLOAD_PRESET", "NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET"],
} as const;

export const STORE_URL_ALIASES = ["ECOMMERCE_STORE_URL", "STORE_URL", "NEXT_PUBLIC_STORE_URL", "VITE_STORE_URL"] as const;

export const SECRET_LABELS: Record<string, string> = {
  stripeSecretKey: "Stripe secret key",
  stripePublishableKey: "Stripe publishable key",
  stripeWebhookSecret: "Stripe webhook secret",
  smtpHost: "SMTP host",
  smtpPort: "SMTP port",
  smtpUser: "SMTP user",
  smtpPass: "SMTP password",
};

/** Platform / local keys that should never land on a tenant. */
const IGNORED_KEYS = new Set([
  "ENV",
  "NODE_ENV",
  "MONGODB_URL",
  "MONGODB_URI",
  "DATABASE_URL",
  "ADMIN_USERNAME",
  "ADMIN_PASSWORD",
  "ADMIN_DASHBOARD_URL",
  "PLATFORM_ENC_KEY",
  "PLATFORM_DB_NAME",
  "PORT",
  "NEXT_PUBLIC_API_URL",
  "VITE_API_URL",
  "NEXTAUTH_URL",
  "NEXTAUTH_SECRET",
  "JWT_SECRET",
]);

export type EnvImportMatch = {
  envKey: string;
  label: string;
  field: string;
  value: string;
};

export type EnvImportResult = {
  secrets: Record<string, string>;
  cloudinary: { cloudName?: string; uploadPreset?: string };
  storeUrl: string;
  matched: EnvImportMatch[];
  ignored: string[];
  unknown: string[];
};

export function parseEnvText(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");

  for (const rawLine of normalized.split("\n")) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (/^export\s+/i.test(line)) line = line.replace(/^export\s+/i, "");

    const eq = line.indexOf("=");
    if (eq < 1) continue;

    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;

    let value = line.slice(eq + 1).trim();
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.endsWith(quote) && value.length >= 2) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }

  return out;
}

/** True when the clipboard looks like a .env file, not a single value. */
export function looksLikeDotEnv(text: string): boolean {
  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const pairs = lines.filter(
    (l) => /^[A-Za-z_][A-Za-z0-9_]*\s*=/.test(l) || /^export\s+[A-Za-z_][A-Za-z0-9_]*\s*=/i.test(l)
  );
  return pairs.length >= 2;
}

function pick(
  parsed: Record<string, string>,
  aliases: readonly string[],
  consumed: Set<string>
): { envKey: string; value: string } | null {
  for (const key of aliases) {
    const value = parsed[key];
    if (typeof value === "string" && value.length > 0) {
      consumed.add(key);
      return { envKey: key, value };
    }
  }
  return null;
}

export function importFromEnvText(text: string): EnvImportResult {
  const parsed = parseEnvText(text);
  const consumed = new Set<string>();
  const matched: EnvImportMatch[] = [];
  const secrets: Record<string, string> = {};
  const cloudinary: { cloudName?: string; uploadPreset?: string } = {};

  for (const [field, aliases] of Object.entries(SECRET_ALIASES)) {
    const hit = pick(parsed, aliases, consumed);
    if (!hit) continue;
    secrets[field] = hit.value;
    matched.push({ envKey: hit.envKey, label: SECRET_LABELS[field] || field, field, value: hit.value });
  }

  for (const [field, aliases] of Object.entries(CLOUDINARY_ALIASES)) {
    const hit = pick(parsed, aliases, consumed);
    if (!hit) continue;
    cloudinary[field as keyof typeof cloudinary] = hit.value;
    matched.push({
      envKey: hit.envKey,
      label: field === "cloudName" ? "Cloudinary cloud name" : "Cloudinary upload preset",
      field,
      value: hit.value,
    });
  }

  let storeUrl = "";
  const storeHit = pick(parsed, STORE_URL_ALIASES, consumed);
  if (storeHit) {
    storeUrl = storeHit.value;
    matched.push({ envKey: storeHit.envKey, label: "Storefront URL", field: "storeUrl", value: storeHit.value });
  }

  const ignored: string[] = [];
  const unknown: string[] = [];
  for (const key of Object.keys(parsed)) {
    if (consumed.has(key)) continue;
    if (IGNORED_KEYS.has(key)) ignored.push(key);
    else unknown.push(key);
  }

  return { secrets, cloudinary, storeUrl, matched, ignored, unknown };
}

export const ENV_PLACEHOLDER = `# Paste a .env — Stripe, SMTP, Cloudinary, store URL
STRIPE_SECRET_KEY=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_WEBHOOK_SECRET=
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=
CLOUDINARY_UPLOAD_PRESET=
ECOMMERCE_STORE_URL=
`;
