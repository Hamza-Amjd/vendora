import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { CampaignInputSchema, CampaignStatusPatchSchema, pruneBenefit } from "@/lib/campaigns/schema";
import { invalidateCampaigns } from "@/lib/campaigns/cache";
import { deriveStatus } from "@/lib/campaigns/status";
import { getCampaignStats } from "@/lib/campaigns/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    const { Campaign, Order } = ctx.models;

    const campaign = await Campaign.findById(params.campaignId).lean();
    if (!campaign) return withCors(req, NextResponse.json({ message: "Campaign not found" }, { status: 404 }));

    const stats = await getCampaignStats(Order, params.campaignId);

    return withCors(req, NextResponse.json({ ...campaign, derivedStatus: deriveStatus(campaign as any), stats }, { status: 200 }));
  } catch (err) {
    console.error("[campaignId_GET]", err);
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
    const { Campaign } = ctx.models;

    const existing = await Campaign.findById(params.campaignId);
    if (!existing) return withCors(req, NextResponse.json({ message: "Campaign not found" }, { status: 404 }));

    const body = await req.json().catch(() => null);

    // A body that's ONLY { status } is a status-only patch (pause/resume/
    // archive from the list page) — anything else goes through the full
    // campaign validator.
    const isStatusOnly = body && typeof body === "object" && Object.keys(body).length === 1 && "status" in body;

    if (isStatusOnly) {
      const parsed = CampaignStatusPatchSchema.safeParse(body);
      if (!parsed.success) {
        return withCors(req, NextResponse.json({ message: "Invalid status", issues: parsed.error.issues }, { status: 400 }));
      }
      existing.status = parsed.data.status;
      await existing.save();
    } else {
      const parsed = CampaignInputSchema.safeParse(body);
      if (!parsed.success) {
        return withCors(
          req,
          NextResponse.json({ message: "Invalid campaign", issues: parsed.error.issues }, { status: 400 })
        );
      }
      const input = pruneBenefit(parsed.data);
      existing.set({
        ...input,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
      });
      await existing.save();
    }

    invalidateCampaigns(ctx.tenant.slug);

    return withCors(req, NextResponse.json({ ...existing.toObject(), derivedStatus: deriveStatus(existing) }, { status: 200 }));
  } catch (err) {
    console.error("[campaignId_POST]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};

export const DELETE = async (req: NextRequest, props: { params: Promise<{ campaignId: string }> }) => {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Campaign, Order } = ctx.models;

    const referenced = await Order.exists({ "appliedCampaigns.campaign": params.campaignId });
    if (referenced) {
      return withCors(
        req,
        NextResponse.json(
          { message: "This campaign has orders attached to it — archive it instead of deleting." },
          { status: 409 }
        )
      );
    }

    await Campaign.findByIdAndDelete(params.campaignId);
    invalidateCampaigns(ctx.tenant.slug);

    return withCors(req, new NextResponse("Campaign deleted", { status: 200 }));
  } catch (err) {
    console.error("[campaignId_DELETE]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};
