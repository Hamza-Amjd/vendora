import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { CampaignInputSchema, pruneBenefit } from "@/lib/campaigns/schema";
import { invalidateCampaigns } from "@/lib/campaigns/cache";
import { deriveStatus } from "@/lib/campaigns/status";
import { getAllCampaignStats } from "@/lib/campaigns/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return await withCors(req, new NextResponse(null, { status: 204 }));
}

export const GET = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Campaign, Order } = ctx.models;

    const [docs, statsById] = await Promise.all([Campaign.find().sort({ updatedAt: -1 }).lean(), getAllCampaignStats(Order)]);
    const withStatus = docs.map((d: any) => ({
      ...d,
      derivedStatus: deriveStatus(d),
      stats: statsById.get(String(d._id)) ?? { redemptions: 0, discountTotal: 0, revenue: 0 },
    }));

    return withCors(req, NextResponse.json(withStatus, { status: 200 }));
  } catch (err) {
    console.error("[campaigns_GET]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};

export const POST = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Campaign } = ctx.models;

    const body = await req.json().catch(() => null);
    const parsed = CampaignInputSchema.safeParse(body);
    if (!parsed.success) {
      return withCors(
        req,
        NextResponse.json({ message: "Invalid campaign", issues: parsed.error.issues }, { status: 400 })
      );
    }
    const input = pruneBenefit(parsed.data);

    const campaign = await Campaign.create({
      ...input,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
    });

    invalidateCampaigns(ctx.tenant.slug);

    return withCors(req, NextResponse.json({ ...campaign.toObject(), derivedStatus: deriveStatus(campaign) }, { status: 200 }));
  } catch (err) {
    console.error("[campaigns_POST]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};
