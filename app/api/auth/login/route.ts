import { NextRequest, NextResponse } from "next/server";

import {
  applySessionCookie,
  createAdminSessionToken,
  delay,
  getClientIp,
  isAllowedLoginOrigin,
} from "@/lib/admin-auth";
import {
  authenticateAdmin,
  clearFailedAttempts,
  getLockout,
  recordFailedAttempt,
} from "@/lib/platform/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function lockedResponse(retryAfterMs: number) {
  const retryAfter = Math.ceil(retryAfterMs / 1000);
  return NextResponse.json(
    { message: "Too many failed attempts. Try again later.", retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

export async function POST(request: NextRequest) {
  try {
    if (!isAllowedLoginOrigin(request)) {
      return NextResponse.json({ message: "Invalid request origin" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const username = typeof body?.username === "string" ? body.username : "";
    const password = typeof body?.password === "string" ? body.password : "";

    // Rate limit per IP *and* per account so one attacker cannot lock every
    // store's owner out by hammering a shared address.
    const ip = getClientIp(request);
    const keys = [`ip:${ip}`];
    if (username) keys.push(`user:${username.toLowerCase().trim()}`);

    for (const key of keys) {
      const lockout = await getLockout(key);
      if (lockout.locked) return lockedResponse(lockout.retryAfterMs);
    }

    if (!username || !password) {
      await delay(400);
      return NextResponse.json({ message: "Invalid credentials" }, { status: 401 });
    }

    const result = await authenticateAdmin(username, password);

    if (!result.ok) {
      let locked = false;
      let retryAfterMs = 0;
      for (const key of keys) {
        const failed = await recordFailedAttempt(key);
        if (failed.locked) {
          locked = true;
          retryAfterMs = Math.max(retryAfterMs, failed.retryAfterMs);
        }
      }

      await delay(400 + Math.floor(Math.random() * 200));
      if (locked) return lockedResponse(retryAfterMs);

      // Never reveal whether the username existed.
      return NextResponse.json({ message: "Invalid credentials" }, { status: 401 });
    }

    await Promise.all(keys.map((key) => clearFailedAttempts(key)));

    const response = NextResponse.json({ message: "Login successful" }, { status: 200 });
    return applySessionCookie(
      response,
      createAdminSessionToken(result.username, result.tenantSlug, result.role)
    );
  } catch (error) {
    console.error("[auth_login]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
