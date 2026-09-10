import { NextRequest, NextResponse } from "next/server";

import { requireSuperadmin } from "@/lib/api-auth";
import { platformModels } from "@/lib/platform/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Rich store directory for the superadmin UI. */
export async function GET(request: NextRequest) {
  const auth = requireSuperadmin(request);
  if (auth.error) return auth.error;

  const { Tenant, AdminUser } = await platformModels();
  const [tenants, adminCounts] = await Promise.all([
    Tenant.find({}).sort({ name: 1 }).lean(),
    AdminUser.aggregate([
      { $match: { tenantSlug: { $ne: "*" } } },
      { $group: { _id: "$tenantSlug", count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map<string, number>(
    adminCounts.map((a: { _id: string; count: number }) => [a._id, a.count])
  );

  return NextResponse.json(
    tenants.map((t) => ({
      slug: t.slug,
      name: t.name,
      status: t.status || "active",
      dbName: t.dbName,
      storeUrl: t.storeUrl || "",
      branding: {
        displayName: t.branding?.displayName || t.name,
        logoUrl: t.branding?.logoUrl || "",
        primaryColor: t.branding?.primaryColor || "#0f172a",
        slogan: t.branding?.slogan || "",
      },
      features: t.features || {},
      adminCount: countMap.get(t.slug) || 0,
      createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : undefined,
    }))
  );
}

