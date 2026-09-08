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
  if (tenantMatch) {
    const [, slug, rest] = tenantMatch;
    const headers = new Headers(request.headers);
    headers.set("x-tenant", slug);

    const url = request.nextUrl.clone();
    url.pathname = `/api${rest}`;

    return NextResponse.rewrite(url, { request: { headers } });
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

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
