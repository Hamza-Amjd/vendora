import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/admin-auth";

const PUBLIC_FILE = /\.(?:ico|png|jpg|jpeg|gif|webp|svg|txt|xml)$/i;

/** /api/t/<slug>/rest -> /api/rest, with the slug forwarded as a header. */
const TENANT_API = /^\/api\/t\/([a-z0-9][a-z0-9-]{0,62})(\/.*)$/;

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Storefront API calls carry the store in the path. Rewrite to the existing
  // route tree and pass the slug along as a request header. Only the slug is
  // parsed here - resolving it against the registry needs the database, which
  // must not run in the proxy.
  const tenantMatch = pathname.match(TENANT_API);

  // Handle CORS preflight requests for API endpoints
  if (request.method === "OPTIONS" && (tenantMatch || pathname.startsWith("/api/"))) {
    const origin = request.headers.get("origin") || "*";
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Accept, X-Requested-With, Authorization, x-tenant",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Max-Age": "86400",
        "Vary": "Origin",
      },
    });
  }

  // Storefront API calls carry the store in the path. Rewrite to the existing
  // route tree and pass the slug along as a request header. Only the slug is
  // parsed here - resolving it against the registry needs the database, which
  // must not run in the proxy.
  if (tenantMatch) {
    const [, slug, rest] = tenantMatch;
    const headers = new Headers(request.headers);
    headers.set("x-tenant", slug);

    const url = request.nextUrl.clone();
    url.pathname = `/api${rest}`;

    const response = NextResponse.rewrite(url, { request: { headers } });
    const origin = request.headers.get("origin");
    if (origin) {
      response.headers.set("Access-Control-Allow-Origin", origin);
      response.headers.set("Access-Control-Allow-Credentials", "true");
      response.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      response.headers.set("Access-Control-Allow-Headers", "Content-Type, Accept, X-Requested-With, Authorization, x-tenant");
      response.headers.set("Vary", "Origin");
    }
    return response;
  }

  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next") ||
    PUBLIC_FILE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const session = getSessionFromRequest(request);

  if (pathname === "/login") {
    if (session) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("from", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Super Admin is scoped to superadmin sessions only (tid === "*", the
  // ALL_TENANTS sentinel in lib/platform/models.ts - duplicated here rather
  // than imported, since this file must stay free of Mongoose).
  if (pathname.startsWith("/super-admin") && session.tid !== "*") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
