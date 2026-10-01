import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_EXPORT = 20_000;

function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const GET = async (req: NextRequest, props: { params: Promise<{ campaignId: string }> }) => {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { CampaignCode } = ctx.models;

    const { searchParams } = new URL(req.url);
    const batchId = searchParams.get("batchId") || undefined;
    const filter: Record<string, unknown> = { campaign: params.campaignId };
    if (batchId) filter.batchId = batchId;

    const codes = await CampaignCode.find(filter).sort({ createdAt: -1 }).limit(MAX_EXPORT).lean<any[]>();

    const header = ["code", "maxUses", "uses", "disabled", "assignedEmailKey", "redeemedAt", "orderId", "batchId", "createdAt"];
    const rows = codes.map((c) =>
      [c.code, c.maxUses, c.uses, c.disabled, c.assignedEmailKey ?? "", c.redeemedAt ?? "", c.orderId ?? "", c.batchId ?? "", c.createdAt]
        .map(csvCell)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");

    const res = new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="campaign-${params.campaignId}-codes.csv"`,
      },
    });
    return withCors(req, res);
  } catch (err) {
    console.error("[campaign_codes_export_GET]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};
