import { NextRequest, NextResponse } from "next/server";

import { sessionCookieOptions } from "@/lib/admin-auth";
import { requireSuperadmin } from "@/lib/api-auth";
import { getTenantBySlug } from "@/lib/platform/tenants";
import { STORE_COOKIE } from "@/lib/tenant-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Lets a superadmin session pin itself to one store to browse its dashboard,
 * or clear back to the platform-wide view. Store-scoped sessions never hit
 * this route - their store comes from the session token itself.
 */
export async function POST(request: NextRequest) {
  const auth = requireSuperadmin(request);
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const slug = String(body?.tenantSlug || "").toLowerCase().trim();

  if (!slug) {
    const response = NextResponse.json({ message: "Cleared" });
    response.cookies.set(STORE_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
    return response;
  }

  const tenant = await getTenantBySlug(slug);
  if (!tenant) return NextResponse.json({ message: "Store not found" }, { status: 404 });

  const response = NextResponse.json({ message: "Switched", slug: tenant.slug, name: tenant.name });
  response.cookies.set(STORE_COOKIE, tenant.slug, sessionCookieOptions());
  return response;
}
