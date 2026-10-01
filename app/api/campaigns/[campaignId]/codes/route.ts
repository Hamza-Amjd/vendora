import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { generateBatch, normalizeCode } from "@/lib/campaigns/codes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_GENERATE = 5000;
const MAX_LENGTH = 16;
const MAX_PAGE_SIZE = 200;

export async function OPTIONS(req: NextRequest) {
  return await withCors(req, new NextResponse(null, { status: 204 }));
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
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(searchParams.get("pageSize")) || 50));
    const batchId = searchParams.get("batchId") || undefined;

    const filter: Record<string, unknown> = { campaign: params.campaignId };
    if (batchId) filter.batchId = batchId;

    const [codes, total] = await Promise.all([
      CampaignCode.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      CampaignCode.countDocuments(filter),
    ]);

    return withCors(req, NextResponse.json({ codes, total, page, pageSize }, { status: 200 }));
  } catch (err) {
    console.error("[campaign_codes_GET]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};

export const POST = async (req: NextRequest, props: { params: Promise<{ campaignId: string }> }) => {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Campaign, CampaignCode } = ctx.models;

    const campaign = await Campaign.findById(params.campaignId).select("_id").lean();
    if (!campaign) return withCors(req, NextResponse.json({ message: "Campaign not found" }, { status: 404 }));

    const body = await req.json().catch(() => null);

    // A single shared code: { code: "SAVE20", maxUses?: 0 }
    if (body && typeof body.code === "string") {
      const code = normalizeCode(body.code);
      if (!code) return withCors(req, NextResponse.json({ message: "Invalid code" }, { status: 400 }));
      const existing = await CampaignCode.findOne({ code }).lean();
      if (existing) return withCors(req, NextResponse.json({ message: "That code is already in use" }, { status: 409 }));

      const doc = await CampaignCode.create({
        campaign: params.campaignId,
        code,
        maxUses: Math.max(0, Number(body.maxUses) || 0),
      });
      return withCors(req, NextResponse.json({ codes: [doc] }, { status: 200 }));
    }

    // A generated batch: { count, prefix?, length?, maxUses? }
    const count = Math.min(MAX_GENERATE, Math.max(1, Number(body?.count) || 0));
    if (!count) return withCors(req, NextResponse.json({ message: "count is required" }, { status: 400 }));
    const prefix = typeof body?.prefix === "string" ? body.prefix.trim().toUpperCase().slice(0, 12) : "";
    const length = Math.min(MAX_LENGTH, Math.max(4, Number(body?.length) || 8));
    const maxUses = Math.max(0, Number(body?.maxUses) || 1);
    const batchId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    const codes = await generateBatch(CampaignCode, { campaignId: params.campaignId, count, prefix, length, maxUses, batchId });

    return withCors(req, NextResponse.json({ batchId, requested: count, generated: codes.length, codes }, { status: 200 }));
  } catch (err) {
    console.error("[campaign_codes_POST]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};
