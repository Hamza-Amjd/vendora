import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest, type SessionPayload } from "./admin-auth";
import { ALL_TENANTS } from "./platform/models";

/**
 * Authorization for API routes.
 *
 * The proxy only guards page navigation - it deliberately lets /api through so
 * storefronts can reach it. Every route therefore has to state its own access
 * rule, and with one deployment serving many stores an unguarded write endpoint
 * would let anyone edit any store's catalogue.
 */

export function getAdminSession(request: NextRequest): SessionPayload | null {
  return getSessionFromRequest(request);
}

export function isAdmin(request: NextRequest): boolean {
  return getAdminSession(request) !== null;
}

/**
 * Gate an admin-only handler.
 *
 *   const auth = requireAdmin(req);
 *   if (auth.error) return auth.error;
 */
export function requireAdmin(
  request: NextRequest
): { session: SessionPayload; error: null } | { session: null; error: NextResponse } {
  const session = getAdminSession(request);
  if (!session) {
    return {
      session: null,
      error: NextResponse.json({ message: "Unauthorized" }, { status: 401 }),
    };
  }
  return { session, error: null };
}

/**
 * Gate a superadmin-only handler (session scoped to every tenant, tid === "*").
 *
 *   const auth = requireSuperadmin(req);
 *   if (auth.error) return auth.error;
 */
export function requireSuperadmin(
  request: NextRequest
): { session: SessionPayload; error: null } | { session: null; error: NextResponse } {
  const auth = requireAdmin(request);
  if (auth.error) return auth;
  if (auth.session.tid !== ALL_TENANTS) {
    return {
      session: null,
      error: NextResponse.json({ message: "Forbidden" }, { status: 403 }),
    };
  }
  return auth;
}

/**
 * Restrict which fields an unauthenticated caller may write.
 *
 * Used where one endpoint serves both audiences - a shopper attaching a payment
 * screenshot and an admin changing order status hit the same handler, and only
 * the admin may touch the status.
 */
export function filterFieldsForCaller<T extends Record<string, unknown>>(
  request: NextRequest,
  body: T,
  publicFields: readonly (keyof T)[]
): { data: Partial<T>; rejected: string[] } {
  if (isAdmin(request)) return { data: body, rejected: [] };

  const data: Partial<T> = {};
  const rejected: string[] = [];

  for (const key of Object.keys(body) as (keyof T)[]) {
    if (body[key] === undefined) continue;
    if (publicFields.includes(key)) data[key] = body[key];
    else rejected.push(String(key));
  }

  return { data, rejected };
}
