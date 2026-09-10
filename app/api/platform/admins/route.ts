import { NextRequest, NextResponse } from "next/server";

import { requireSuperadmin } from "@/lib/api-auth";
import { hashPassword } from "@/lib/platform/password";
import { ALL_TENANTS, platformModels, type AdminUserDoc } from "@/lib/platform/models";
import { getTenantBySlug } from "@/lib/platform/tenants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROLES = ["owner", "staff", "superadmin"] as const;
const USERNAME_RE = /^[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])?$/;

function sanitize(user: AdminUserDoc, storeName: string) {
  return {
    id: String(user._id),
    username: user.username,
    displayName: user.displayName || "",
    tenantSlug: user.tenantSlug,
    storeName,
    role: user.role,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

export async function GET(request: NextRequest) {
  const auth = requireSuperadmin(request);
  if (auth.error) return auth.error;

  const { AdminUser, Tenant } = await platformModels();
  const [users, tenants] = await Promise.all([
    AdminUser.find({}, { passwordHash: 0 }).sort({ createdAt: -1 }).lean<AdminUserDoc[]>(),
    Tenant.find({}, { slug: 1, name: 1 }).lean(),
  ]);

  const storeNames = new Map(tenants.map((t) => [t.slug, t.name]));

  return NextResponse.json(
    users.map((user) =>
      sanitize(
        user,
        user.tenantSlug === ALL_TENANTS
          ? "All stores"
          : storeNames.get(user.tenantSlug) || user.tenantSlug
      )
    )
  );
}

export async function POST(request: NextRequest) {
  const auth = requireSuperadmin(request);
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ message: "Invalid body" }, { status: 400 });

  const username = String(body.username || "").toLowerCase().trim();
  const password = String(body.password || "");
  const displayName = String(body.displayName || "").trim();
  const role = body.role;

  if (!USERNAME_RE.test(username)) {
    return NextResponse.json(
      { message: "Username must be 3-32 characters: lowercase letters, numbers, dots, underscores or hyphens." },
      { status: 400 }
    );
  }
  if (password.length < 8) {
    return NextResponse.json({ message: "Password must be at least 8 characters." }, { status: 400 });
  }
  if (!ROLES.includes(role)) {
    return NextResponse.json({ message: "Invalid role." }, { status: 400 });
  }

  let tenantSlug = ALL_TENANTS;
  if (role !== "superadmin") {
    tenantSlug = String(body.tenantSlug || "").toLowerCase().trim();
    if (!tenantSlug) {
      return NextResponse.json({ message: "Select a store for this admin." }, { status: 400 });
    }
    const tenant = await getTenantBySlug(tenantSlug);
    if (!tenant) {
      return NextResponse.json({ message: "That store could not be found." }, { status: 400 });
    }
  }

  const { AdminUser, Tenant } = await platformModels();
  const existing = await AdminUser.findOne({ username }).lean();
  if (existing) {
    return NextResponse.json({ message: "That username is already taken." }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const created = await AdminUser.create({
    username,
    passwordHash,
    displayName,
    tenantSlug,
    role,
    status: "active",
  });

  const storeName =
    tenantSlug === ALL_TENANTS
      ? "All stores"
      : (await Tenant.findOne({ slug: tenantSlug }, { name: 1 }).lean<{ name: string } | null>())
          ?.name || tenantSlug;

  return NextResponse.json(sanitize(created.toObject(), storeName), { status: 201 });
}
