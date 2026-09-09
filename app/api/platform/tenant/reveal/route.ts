import { NextRequest, NextResponse } from "next/server";

import { delay, getClientIp } from "@/lib/admin-auth";
import { requireAdmin } from "@/lib/api-auth";
import {
  clearFailedAttempts,
  getLockout,
  recordFailedAttempt,
} from "@/lib/platform/auth";
import { ALL_TENANTS, platformModels, type AdminUserDoc } from "@/lib/platform/models";
import { verifyPassword } from "@/lib/platform/password";
import { getTenantBySlug, getTenantSecrets } from "@/lib/platform/tenants";
import { STORE_COOKIE } from "@/lib/tenant-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveSlug(request: NextRequest, tid: string) {
  if (tid !== ALL_TENANTS) return tid;
  return request.cookies.get(STORE_COOKIE)?.value || "";
}

function lockedResponse(retryAfterMs: number) {
  const retryAfter = Math.ceil(retryAfterMs / 1000);
  return NextResponse.json(
    { message: "Too many failed attempts. Try again later.", retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

export async function POST(request: NextRequest) {
  try {
    const auth = requireAdmin(request);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const password = typeof body?.password === "string" ? body.password : "";

    const username = auth.session.sub;
    const ip = getClientIp(request);
    const keys = [`ip:${ip}`, `user:${username.toLowerCase().trim()}`];

    // Check rate limiting / lockout
    for (const key of keys) {
      const lockout = await getLockout(key);
      if (lockout.locked) return lockedResponse(lockout.retryAfterMs);
    }

    if (!password) {
      await delay(300);
      return NextResponse.json({ message: "Password is required" }, { status: 400 });
    }

    const { AdminUser } = await platformModels();
    const user = await AdminUser.findOne({
      username: username.toLowerCase().trim(),
    }).lean<AdminUserDoc | null>();

    if (!user || user.status !== "active") {
      return NextResponse.json({ message: "Account not authorized" }, { status: 403 });
    }

    const passwordOk = await verifyPassword(password, user.passwordHash);

    if (!passwordOk) {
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

      return NextResponse.json({ message: "Incorrect password" }, { status: 401 });
    }

    // Success - clear failed attempts
    await Promise.all(keys.map((key) => clearFailedAttempts(key)));

    const slug = resolveSlug(request, auth.session.tid);
    const tenant = slug ? await getTenantBySlug(slug) : null;
    if (!tenant) {
      return NextResponse.json({ message: "Store not found" }, { status: 404 });
    }

    const secrets = getTenantSecrets(tenant);

    return NextResponse.json({
      message: "Secrets revealed",
      secrets: {
        stripeSecretKey: secrets.stripeSecretKey || "",
        stripePublishableKey: secrets.stripePublishableKey || "",
        stripeWebhookSecret: secrets.stripeWebhookSecret || "",
        smtpHost: secrets.smtpHost || "",
        smtpPort: secrets.smtpPort || "",
        smtpUser: secrets.smtpUser || "",
        smtpPass: secrets.smtpPass || "",
      },
    });
  } catch (error) {
    console.error("[reveal_secrets]", error);
    return NextResponse.json({ message: "Failed to reveal secrets" }, { status: 500 });
  }
}
