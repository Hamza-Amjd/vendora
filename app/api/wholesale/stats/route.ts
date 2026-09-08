import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { WholesaleRequest } = ctx.models;

    const [total, pending, reviewed, approved, rejected, completed] =
      await Promise.all([
        WholesaleRequest.countDocuments(),
        WholesaleRequest.countDocuments({ status: "pending" }),
        WholesaleRequest.countDocuments({ status: "reviewed" }),
        WholesaleRequest.countDocuments({ status: "approved" }),
        WholesaleRequest.countDocuments({ status: "rejected" }),
        WholesaleRequest.countDocuments({ status: "completed" }),
      ]);

    return NextResponse.json({
      total,
      pending,
      reviewed,
      approved,
      rejected,
      completed,
    });
  } catch (error: any) {
    console.error("Error fetching wholesale stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch wholesale stats" },
      { status: 500 }
    );
  }
}
