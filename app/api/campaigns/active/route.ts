import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext, withCors } from "@/lib/tenant-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return await withCors(req, new NextResponse(null, { status: 204 }));
}

/**
 * Public: the display payload for every campaign currently live (active
 * status, within its schedule) that has something to show — a badge, a
 * cart message, an announcement bar or a popup. Pricing is NOT here; a
 * storefront still gets the actual discount from POST /api/cart/quote.
 * This only drives what to show BEFORE a cart exists (an announcement bar
 * on every page, a popup on load).
 */
export const GET = async (req: NextRequest) => {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Campaign } = ctx.models;

    const now = new Date();
    const docs = await Campaign.find({
      status: "active",
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ],
    })
      .select("title type trigger priority conditions.minSubtotal conditions.minQuantity display")
      .sort({ priority: -1 })
      .lean<any[]>();

    const campaigns = docs
      .filter((d) => {
        const display = d.display || {};
        return Boolean(display.badge || display.progressMessage || display.appliedMessage || display.announcement?.enabled || display.popup?.enabled);
      })
      .map((d) => ({
        id: String(d._id),
        type: d.type,
        trigger: d.trigger,
        title: d.title,
        minSubtotal: d.conditions?.minSubtotal ?? 0,
        minQuantity: d.conditions?.minQuantity ?? 0,
        badge: d.display?.badge || "",
        progressMessage: d.display?.progressMessage || "",
        appliedMessage: d.display?.appliedMessage || "",
        showProgressBar: d.display?.showProgressBar ?? true,
        announcement: d.display?.announcement?.enabled
          ? { text: d.display.announcement.text, link: d.display.announcement.link, showCountdown: d.display.announcement.showCountdown }
          : null,
        popup: d.display?.popup?.enabled
          ? {
              headline: d.display.popup.headline,
              body: d.display.popup.body,
              image: d.display.popup.image,
              ctaLabel: d.display.popup.ctaLabel,
              captureEmail: d.display.popup.captureEmail,
              consentText: d.display.popup.consentText,
              delaySeconds: d.display.popup.delaySeconds,
              frequency: d.display.popup.frequency,
              pages: d.display.popup.pages,
              successHeadline: d.display.popup.successHeadline,
              successBody: d.display.popup.successBody,
            }
          : null,
      }));

    const res = NextResponse.json({ campaigns }, { status: 200 });
    // Browser-only caching — not s-maxage: the CORS origin echo and the
    // tenant proxy rewrite make a shared/CDN cache risky across stores.
    res.headers.set("Cache-Control", "private, max-age=60, stale-while-revalidate=300");
    return withCors(req, res);
  } catch (err) {
    console.error("[campaigns_active_GET]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};
