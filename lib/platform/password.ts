import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number
) => Promise<Buffer>;

const PREFIX = "s1";
const KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, KEYLEN);
  return [PREFIX, salt.toString("base64url"), derived.toString("base64url")].join(".");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [prefix, salt, expected] = (stored || "").split(".");
  if (prefix !== PREFIX || !salt || !expected) return false;

  try {
    const derived = await scrypt(password, Buffer.from(salt, "base64url"), KEYLEN);
    const expectedBuf = Buffer.from(expected, "base64url");
    if (expectedBuf.length !== derived.length) return false;
    return timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}
