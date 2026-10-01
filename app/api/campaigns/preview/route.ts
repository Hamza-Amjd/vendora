import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getStoreConfig } from "@/lib/store-config";
import { CampaignInputSchema, pruneBenefit } from "@/lib/campaigns/schema";
import { compileCampaign } from "@/lib/campaigns/compile";
import { buildQuote } from "@/lib/pricing/quote";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return await withCors(req, new NextResponse(null, { status: 204 }));
}

/**
 * Admin-only "test a cart" simulator: runs the real pricing engine against
 * a campaign that may not be saved yet (or an edit of an existing one),
 * combined with every other draft/paused/active campaign, so an admin can
 * see the effect before flipping a store to server pricing or activating
 * a campaign. Never persists anything.
 */
export const POST = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;

    const body = await req.json().catch(() => null);
    const parsed = CampaignInputSchema.safeParse(body?.campaign);
    if (!parsed.success) {
      return withCors(
        req,
        NextResponse.json({ message: "Invalid campaign", issues: parsed.error.issues }, { status: 400 })
      );
    }
    const input = pruneBenefit(parsed.data);

    const config = await getStoreConfig(ctx);
    const extraCampaign = compileCampaign(
      {
        _id: body?.campaignId || "preview",
        title: input.title,
        type: input.type,
        status: "active",
        trigger: input.trigger,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        priority: input.priority,
        createdAt: new Date(),
        combinesWith: input.combinesWith,
        conditions: input.conditions,
        limits: input.limits,
        benefit: input.benefit,
      },
      config.region.currency
    );

    const cart = body?.cart || {};
    const quote = await buildQuote(
      ctx,
      config,
      { items: Array.isArray(cart.items) ? cart.items : [], email: cart.email, codes: cart.codes },
      { includeDrafts: true, extraCampaign }
    );

    return withCors(req, NextResponse.json(quote, { status: 200 }));
  } catch (err) {
    console.error("[campaigns_preview_POST]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};
