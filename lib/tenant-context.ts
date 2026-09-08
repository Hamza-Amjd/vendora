import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest } from "./admin-auth";
import { ALL_TENANTS, type TenantDoc } from "./platform/models";
import { isDevelopment } from "./platform/env";
import { getTenantAllowedOriginsForEnv, getTenantBySlug } from "./platform/tenants";
import { forTenant, type TenantModels } from "./tenant-db";
import type mongoose from "mongoose";

/** Header the proxy sets when a request arrives as /api/t/<slug>/... */
export const TENANT_HEADER = "x-tenant";
/** Lets a superadmin session pin itself to one store. */
export const STORE_COOKIE = "admin_store";

export type TenantContext = {
  tenant: TenantDoc;
  db: mongoose.Connection;
  models: TenantModels;
  /** True when the caller is an authenticated admin rather than a storefront. */
  authenticated: boolean;
};

/**
 * Work out which store a request is for.
 *
 * Storefronts identify themselves through the URL path (`/api/t/<slug>/...`),
 * which the proxy turns into a header. The admin UI instead carries a signed
 * session cookie whose payload names the tenant, so an operator can never
 * address a store they did not sign into.
 */
export function resolveTenantSlug(request: NextRequest): { slug: string | null; authenticated: boolean } {
  const session = getSessionFromRequest(request);

  if (session) {
    if (session.tid !== ALL_TENANTS) {
      return { slug: session.tid, authenticated: true };
    }
    // Superadmin: the store is chosen explicitly, not guessed.
    const picked = request.cookies.get(STORE_COOKIE)?.value || request.headers.get(TENANT_HEADER);
    return { slug: picked || null, authenticated: true };
  }

  return { slug: request.headers.get(TENANT_HEADER), authenticated: false };
}

export async function getTenantContext(request: NextRequest): Promise<TenantContext | null> {
  const { slug, authenticated } = resolveTenantSlug(request);
  if (!slug) return null;

  try {
    const { tenant, db, models } = await forTenant(slug);
    return { tenant, db, models, authenticated };
  } catch {
    return null;
  }
}

/** Throwing variant for route handlers; returns a response on failure. */
export async function requireTenantContext(
  request: NextRequest
): Promise<{ ctx: TenantContext; error: null } | { ctx: null; error: NextResponse }> {
  const ctx = await getTenantContext(request);
  if (!ctx) {
    return {
      ctx: null,
      error: NextResponse.json({ message: "Store could not be resolved" }, { status: 400 }),
    };
  }
  return { ctx, error: null };
}

export function isAllowedOrigin(tenant: TenantDoc | null, origin: string | null): boolean {
  if (!origin) return false;
  const clean = origin.endsWith("/") ? origin.slice(0, -1) : origin;

  // In development, allow all localhost and 127.0.0.1 origins on any port
  if (isDevelopment() && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(clean)) {
    return true;
  }

  // Also check environment-level override
  if (process.env.ECOMMERCE_STORE_URL) {
    const envOrigin = process.env.ECOMMERCE_STORE_URL.replace(/\/$/, "");
    if (envOrigin === clean) return true;
  }

  if (!tenant) return false;
  return getTenantAllowedOriginsForEnv(tenant).includes(clean);
}

/**
 * CORS scoped to one tenant's storefront.
 *
 * The old wildcard (`Access-Control-Allow-Origin: *` alongside
 * `Allow-Credentials: true`) is rejected by browsers anyway, and with many
 * stores behind one origin it is the wrong default.
 */
export function corsHeaders(tenant: TenantDoc | null, origin: string | null): Record<string, string> {
  const base: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, X-Requested-With, Authorization, x-tenant",
    Vary: "Origin",
  };

  if (!origin) return base;

  const allowed = isAllowedOrigin(tenant, origin);
  if (!allowed) return base;

  return {
    ...base,
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
  };
}

export async function withCors(request: NextRequest, response: NextResponse): Promise<NextResponse> {
  const { slug } = resolveTenantSlug(request);
  const tenant = slug ? await getTenantBySlug(slug) : null;
  const headers = corsHeaders(tenant, request.headers.get("origin"));
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value);
  }
  return response;
}
