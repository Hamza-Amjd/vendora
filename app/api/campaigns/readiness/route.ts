import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { decimal } from "@/lib/pricing/reprice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * What PaymentsTab shows before an admin switches a store to server
 * pricing: how many past orders still need the campaign match-key
 * backfill (scripts/backfill-order-keys.mjs), and whether any product has
 * a size price that the storefront and the admin currently disagree about
 * the meaning of — see docs/campaigns.md.
 */
export const GET = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Order, Product } = ctx.models;

    const [totalOrders, missingKeyOrders, sizedProducts] = await Promise.all([
      Order.countDocuments({}),
      Order.countDocuments({
        $or: [
          { customerEmailKey: { $exists: false } },
          { phoneKey: { $exists: false } },
          { addressKey: { $exists: false } },
        ],
      }),
      Product.find({ "sizes.0": { $exists: true } })
        .select("title sizes")
        .lean<any[]>(),
    ]);

    const flaggedProducts = sizedProducts
      .map((p) => ({
        id: String(p._id),
        title: p.title,
        sizes: (p.sizes || [])
          .map((s: any) => ({ name: s.name, priceChange: decimal(s.priceChange) }))
          .filter((s: any) => s.priceChange > 0),
      }))
      .filter((p) => p.sizes.length > 0);

    return withCors(
      req,
      NextResponse.json(
        {
          orders: { total: totalOrders, missingKeys: missingKeyOrders },
          sizedProducts: flaggedProducts,
        },
        { status: 200 }
      )
    );
  } catch (err) {
    console.error("[campaigns_readiness_GET]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};
