import { cookies } from "next/headers";

import { ADMIN_SESSION_COOKIE, readAdminSession } from "./admin-auth";
import { environmentName } from "./platform/env";
import { ALL_TENANTS } from "./platform/models";
import { getTenantBySlug, publicTenantInfo } from "./platform/tenants";
import { STORE_COOKIE } from "./tenant-context";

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
