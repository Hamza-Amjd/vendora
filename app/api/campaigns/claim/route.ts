import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { normalizeEmailKey } from "@/lib/campaigns/identity";
import { generateBatch } from "@/lib/campaigns/codes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return await withCors(req, new NextResponse(null, { status: 204 }));
}

/**
 * Public: email capture for a campaign's popup (see display.popup in
 * app/api/campaigns/active/route.ts). Always answers the same shape
 * regardless of anything we know about that email — this endpoint has no
 * visibility into order history anyway, but it's a habit worth keeping on
 * every public, email-keyed endpoint.
 */
export const POST = async (req: NextRequest) => {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Campaign, CampaignCode, Lead } = ctx.models;

    const body = await req.json().catch(() => null);

    // Honeypot: a real visitor never fills a field hidden by CSS. Answer
    // success without doing anything, so a bot can't tell it was caught.
    if (body?.hp) {
      return withCors(req, NextResponse.json({ success: true }, { status: 200 }));
    }

    const emailKey = normalizeEmailKey(body?.email);
    const campaignId = typeof body?.campaignId === "string" ? body.campaignId : "";
    if (!emailKey || !campaignId) {
      return withCors(req, NextResponse.json({ message: "A valid email and campaign are required" }, { status: 400 }));
    }

    const campaign = await Campaign.findById(campaignId).select("title trigger status").lean<any>();
    if (!campaign) {
      return withCors(req, NextResponse.json({ message: "Campaign not found" }, { status: 404 }));
    }

    await Lead.findOneAndUpdate(
      { email: emailKey, campaign: campaignId },
      { email: emailKey, type: "campaign", campaign: campaignId, source: campaign.title, updatedAt: new Date() },
      { upsert: true, setDefaultsOnInsert: true }
    );

    let code: string | undefined;
    if (campaign.trigger === "code") {
      const existing = await CampaignCode.findOne({ campaign: campaignId, assignedEmailKey: emailKey }).lean<any>();
      if (existing) {
        code = existing.code;
      } else {
        const batchId = `claim-${Date.now().toString(36)}`;
        const generated = await generateBatch(CampaignCode, { campaignId, count: 1, batchId, maxUses: 1, assignedEmailKey: emailKey });
        code = generated[0];
      }
    }

    return withCors(req, NextResponse.json({ success: true, code }, { status: 200 }));
  } catch (err) {
    console.error("[campaigns_claim_POST]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};
