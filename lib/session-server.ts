import { cookies } from "next/headers";

import { ADMIN_SESSION_COOKIE, readAdminSession } from "./admin-auth";
import { environmentName } from "./platform/env";
import { ALL_TENANTS } from "./platform/models";
import { getTenantBySlug, publicTenantInfo } from "./platform/tenants";
import { STORE_COOKIE } from "./tenant-context";
import { forTenant } from "./tenant-db";
import { DEFAULT_STORE_CONFIG, getStoreConfig, type StoreConfig } from "./store-config";

export type CurrentSession = {
  username: string;
  role: string;
  isSuperadmin: boolean;
  environment: "development" | "production";
  tenant: ReturnType<typeof publicTenantInfo> | null;
};

/**
 * Session plus resolved tenant branding, for server components.
 *
 * Branding is deliberately only available here - the sign-in screen must not
 * reveal which stores exist.
 */
export async function getCurrentSession(): Promise<CurrentSession | null> {
  const store = await cookies();
  const session = readAdminSession(store.get(ADMIN_SESSION_COOKIE)?.value);
  if (!session) return null;

  const isSuperadmin = session.tid === ALL_TENANTS;
  const slug = isSuperadmin ? store.get(STORE_COOKIE)?.value || "" : session.tid;
  const tenant = slug ? await getTenantBySlug(slug) : null;

  return {
    username: session.sub,
    role: session.role,
    isSuperadmin,
    environment: environmentName(),
    tenant: tenant ? publicTenantInfo(tenant) : null,
  };
}

/**
 * Tenant-bound models for server components.
 *
 * The route-handler path uses `requireTenantContext(request)`; pages have no
 * request object, so they resolve the tenant from the session cookie instead.
 */
export async function getSessionModels() {
  const store = await cookies();
  const session = readAdminSession(store.get(ADMIN_SESSION_COOKIE)?.value);
  if (!session) return null;

  const slug =
    session.tid === ALL_TENANTS ? store.get(STORE_COOKIE)?.value || "" : session.tid;
  if (!slug) return null;

  const { tenant, models } = await forTenant(slug);
  return { tenant, models, session };
}

/** Throwing variant of `getSessionModels`, for authenticated dashboard code. */
export async function requireSessionModels() {
  const scope = await getSessionModels();
  if (!scope) throw new Error("No signed-in store for this request");
  return scope;
}

/**
 * The signed-in store's commerce configuration, for server components.
 *
 * Falls back to defaults rather than throwing so the dashboard shell still
 * renders for a session with no resolvable store (a superadmin who has not
 * picked one yet).
 */
export async function getSessionStoreConfig(): Promise<StoreConfig> {
  const scope = await getSessionModels();
  if (!scope) return DEFAULT_STORE_CONFIG;
  try {
    return await getStoreConfig(scope);
  } catch {
    return DEFAULT_STORE_CONFIG;
  }
}
