import { platformModels, ALL_TENANTS, type AdminUserDoc } from "./models";
import { verifyPassword } from "./password";
import { getTenantBySlug } from "./tenants";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;

export type LockoutState = { locked: boolean; retryAfterMs: number; remaining: number };

/**
 * Lockout counters live in Mongo rather than process memory: one deployment now
 * serves every store across many serverless instances, so an in-process Map
 * would reset constantly and never actually rate-limit anything.
 */
export async function getLockout(key: string): Promise<LockoutState> {
  const { LoginAttempt } = await platformModels();
  const state = await LoginAttempt.findOne({ key }).lean<{
    count: number;
    windowStart: Date;
    lockedUntil: Date | null;
  } | null>();

  if (!state) return { locked: false, retryAfterMs: 0, remaining: MAX_ATTEMPTS };

  const now = Date.now();
  if (state.lockedUntil && state.lockedUntil.getTime() > now) {
    return { locked: true, retryAfterMs: state.lockedUntil.getTime() - now, remaining: 0 };
  }
  if (now - state.windowStart.getTime() > WINDOW_MS) {
    await LoginAttempt.deleteOne({ key });
    return { locked: false, retryAfterMs: 0, remaining: MAX_ATTEMPTS };
  }
  return { locked: false, retryAfterMs: 0, remaining: Math.max(0, MAX_ATTEMPTS - state.count) };
}

export async function recordFailedAttempt(key: string): Promise<LockoutState> {
  const { LoginAttempt } = await platformModels();
  const now = new Date();
  const existing = await LoginAttempt.findOne({ key });

  if (!existing || now.getTime() - existing.windowStart.getTime() > WINDOW_MS) {
    await LoginAttempt.findOneAndUpdate(
      { key },
      {
        key,
        count: 1,
        windowStart: now,
        lockedUntil: null,
        expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
      },
      { upsert: true }
    );
    return { remaining: MAX_ATTEMPTS - 1, locked: false, retryAfterMs: 0 };
  }

  const count = (existing.count || 0) + 1;
  const locked = count >= MAX_ATTEMPTS;
  await LoginAttempt.updateOne(
    { key },
    {
      count,
      lockedUntil: locked ? new Date(now.getTime() + LOCKOUT_MS) : null,
      expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
    }
  );

  return {
    remaining: Math.max(0, MAX_ATTEMPTS - count),
    locked,
    retryAfterMs: locked ? LOCKOUT_MS : 0,
  };
}

export async function clearFailedAttempts(key: string) {
  const { LoginAttempt } = await platformModels();
  await LoginAttempt.deleteOne({ key });
}

export type AuthResult =
  | { ok: true; username: string; tenantSlug: string; role: string }
  | { ok: false };

/**
 * The credentials themselves select the store: an account resolves to exactly
 * one tenant, so the operator never picks a store on the sign-in screen.
 */
export async function authenticateAdmin(username: string, password: string): Promise<AuthResult> {
  const { AdminUser } = await platformModels();

  const user = await AdminUser.findOne({
    username: username.toLowerCase().trim(),
  }).lean<AdminUserDoc | null>();

  if (!user || user.status !== "active") return { ok: false };

  const passwordOk = await verifyPassword(password, user.passwordHash);
  if (!passwordOk) return { ok: false };

  // A non-superadmin must resolve to a tenant that exists and is active.
  if (user.tenantSlug !== ALL_TENANTS) {
    const tenant = await getTenantBySlug(user.tenantSlug);
    if (!tenant || tenant.status !== "active") return { ok: false };
  }

  await AdminUser.updateOne({ _id: user._id }, { lastLoginAt: new Date() });

  return {
    ok: true,
    username: user.username,
    tenantSlug: user.tenantSlug,
    role: user.role,
  };
}
