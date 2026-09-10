import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { requireSuperadmin } from "@/lib/api-auth";
import { clearFailedAttempts } from "@/lib/platform/auth";
import { hashPassword } from "@/lib/platform/password";
import { ALL_TENANTS, platformModels, type AdminUserDoc } from "@/lib/platform/models";
import { getTenantBySlug } from "@/lib/platform/tenants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ROLES = ["owner", "staff", "superadmin"] as const;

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

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const auth = requireSuperadmin(request);
  if (auth.error) return auth.error;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "Admin not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ message: "Invalid body" }, { status: 400 });

  const { AdminUser, Tenant } = await platformModels();
  const target = await AdminUser.findById(id).lean<AdminUserDoc | null>();
  if (!target) return NextResponse.json({ message: "Admin not found" }, { status: 404 });

  const isSelf = target.username === auth.session.sub;
  const wantsRoleChange = body.role !== undefined && body.role !== target.role;
  const wantsStatusChange = body.status !== undefined && body.status !== target.status;

  if (isSelf && (wantsRoleChange || wantsStatusChange)) {
    return NextResponse.json(
      { message: "You can't change your own role or status. Ask another superadmin." },
      { status: 400 }
    );
  }

  const update: Record<string, unknown> = {};

  if (body.displayName !== undefined) {
    update.displayName = String(body.displayName).trim();
  }

  let nextRole: string = target.role;
  if (wantsRoleChange) {
    if (!ROLES.includes(body.role)) {
      return NextResponse.json({ message: "Invalid role." }, { status: 400 });
    }
    nextRole = body.role;
    update.role = nextRole;
  }

  let nextStatus: string = target.status;
  if (wantsStatusChange) {
    if (body.status !== "active" && body.status !== "disabled") {
      return NextResponse.json({ message: "Invalid status." }, { status: 400 });
    }
    nextStatus = body.status;
    update.status = nextStatus;
  }

  // The powerful role is opt-in and explicit: a store slug is never silently
  // reused as "*", and "*" is never silently kept when moving off superadmin.
  if (nextRole === "superadmin") {
    update.tenantSlug = ALL_TENANTS;
  } else if (wantsRoleChange || body.tenantSlug !== undefined) {
    const tenantSlug = String(body.tenantSlug || "").toLowerCase().trim();
    if (!tenantSlug) {
      return NextResponse.json({ message: "Select a store for this admin." }, { status: 400 });
    }
    const tenant = await getTenantBySlug(tenantSlug);
    if (!tenant) {
      return NextResponse.json({ message: "That store could not be found." }, { status: 400 });
    }
    update.tenantSlug = tenantSlug;
  }

  const wasActiveSuperadmin = target.role === "superadmin" && target.status === "active";
  const staysActiveSuperadmin = nextRole === "superadmin" && nextStatus === "active";
  if (wasActiveSuperadmin && !staysActiveSuperadmin) {
    const remaining = await AdminUser.countDocuments({
      _id: { $ne: target._id },
      role: "superadmin",
      status: "active",
    });
    if (remaining === 0) {
      return NextResponse.json(
        { message: "At least one active superadmin is required. Promote another admin first." },
        { status: 400 }
      );
    }
  }

  let passwordReset = false;
  if (typeof body.password === "string" && body.password) {
    if (body.password.length < 8) {
      return NextResponse.json({ message: "Password must be at least 8 characters." }, { status: 400 });
    }
    update.passwordHash = await hashPassword(body.password);
    passwordReset = true;
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ message: "Nothing to update." }, { status: 400 });
  }

  await AdminUser.updateOne({ _id: target._id }, { $set: update });
  if (passwordReset) {
    // A reset password shouldn't stay behind a lockout from earlier failed attempts.
    await clearFailedAttempts(`user:${target.username}`);
  }

  const updated = await AdminUser.findById(id).lean<AdminUserDoc>();
  const finalSlug = updated!.tenantSlug;
  const storeName =
    finalSlug === ALL_TENANTS
      ? "All stores"
      : (await Tenant.findOne({ slug: finalSlug }, { name: 1 }).lean<{ name: string } | null>())
          ?.name || finalSlug;

  return NextResponse.json(sanitize(updated!, storeName));
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const auth = requireSuperadmin(request);
  if (auth.error) return auth.error;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "Admin not found" }, { status: 404 });
  }

  const { AdminUser } = await platformModels();
  const target = await AdminUser.findById(id).lean<AdminUserDoc | null>();
  if (!target) return NextResponse.json({ message: "Admin not found" }, { status: 404 });

  const isSelf = target.username === auth.session.sub;
  if (isSelf) {
    return NextResponse.json(
      { message: "You cannot delete your own account." },
      { status: 400 }
    );
  }

  if (target.role === "superadmin") {
    const remaining = await AdminUser.countDocuments({
      _id: { $ne: target._id },
      role: "superadmin",
      status: "active",
    });
    if (remaining === 0) {
      return NextResponse.json(
        { message: "Cannot delete the last active superadmin. Promote another admin first." },
        { status: 400 }
      );
    }
  }

  await AdminUser.deleteOne({ _id: target._id });
  await clearFailedAttempts(`user:${target.username}`);

  return NextResponse.json({ message: "Admin user removed successfully", id });
}

