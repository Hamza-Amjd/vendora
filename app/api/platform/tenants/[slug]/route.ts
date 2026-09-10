import { NextRequest, NextResponse } from "next/server";

import { requireSuperadmin } from "@/lib/api-auth";
import { platformModels } from "@/lib/platform/models";
import { invalidateTenant } from "@/lib/platform/tenants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> }
) {
  const { slug } = await props.params;
  const auth = requireSuperadmin(request);
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ message: "Invalid body" }, { status: 400 });

  const { Tenant } = await platformModels();
  const tenant = await Tenant.findOne({ slug: slug.toLowerCase().trim() });
  if (!tenant) {
    return NextResponse.json({ message: "Store not found" }, { status: 404 });
  }

  if (body.status !== undefined) {
    if (body.status !== "active" && body.status !== "suspended") {
      return NextResponse.json({ message: "Invalid store status." }, { status: 400 });
    }
    tenant.status = body.status;
  }

  tenant.updatedAt = new Date();
  await tenant.save();
  invalidateTenant(tenant.slug);

  return NextResponse.json({
    slug: tenant.slug,
    name: tenant.name,
    status: tenant.status,
    message: `Store ${tenant.name} is now ${tenant.status}`,
  });
}
