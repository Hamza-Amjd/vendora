import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const ALGO = "aes-256-gcm";
const PREFIX = "v1";

let cachedKey: Buffer | null = null;

function getKey(): Buffer {
  if (cachedKey) return cachedKey;

  const raw = process.env.PLATFORM_ENC_KEY;
  if (!raw) throw new Error("PLATFORM_ENC_KEY is not configured");

  // A 64-char hex string is used directly as a 32-byte key; anything else is
  // stretched with scrypt so a human-typed passphrase still works.
  if (/^[0-9a-f]{64}$/i.test(raw)) {
    cachedKey = Buffer.from(raw, "hex");
  } else {
    if (raw.length < 16) throw new Error("PLATFORM_ENC_KEY must be at least 16 characters");
    cachedKey = scryptSync(raw, "store-admin-platform-v1", 32);
  }

  return cachedKey;
}

/** Encrypt a secret for storage in the tenant registry. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}

/** Decrypt a value written by `encryptSecret`. */
export function decryptSecret(value: string): string {
  const [prefix, iv, tag, ciphertext] = value.split(".");
  if (prefix !== PREFIX || !iv || !tag || !ciphertext) {
    throw new Error("Malformed encrypted value");
  }

  const decipher = createDecipheriv(ALGO, getKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export function isEncrypted(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(`${PREFIX}.`);
}

/** Decrypt if the value was encrypted, otherwise pass it through unchanged. */
export function maybeDecrypt(value: unknown): string {
  if (typeof value !== "string" || value === "") return "";
  return isEncrypted(value) ? decryptSecret(value) : value;
}
