import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getStoreConfig } from "@/lib/store-config";
import { buildQuote } from "@/lib/pricing/quote";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  return await withCors(req, new NextResponse(null, { status: 204 }));
}

/**
 * Public: re-price a cart and evaluate live campaigns without creating
 * anything — what the storefront (once wired up) calls to show the cart
 * sidebar's real total, "add $X more for free shipping" progress, etc.
 * Never cached, and disabled while the store is in legacy pricing mode.
 */
export async function POST(req: NextRequest) {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;

    const config = await getStoreConfig(ctx);
    if (config.checkout.pricingMode !== "server") {
      return withCors(
        req,
        NextResponse.json({ enabled: false, message: "Server pricing is not enabled for this store." }, { status: 409 })
      );
    }

    const body = await req.json().catch(() => ({}));
    const items = Array.isArray(body?.items) ? body.items : [];
    const email = typeof body?.email === "string" ? body.email : undefined;
    const codes = Array.isArray(body?.codes) ? body.codes.slice(0, 5) : undefined;

    const quote = await buildQuote(ctx, config, { items, email, codes }, { fresh: true });

    const res = NextResponse.json({ enabled: true, ...quote }, { status: 200 });
    res.headers.set("Cache-Control", "no-store");
    return withCors(req, res);
  } catch (err) {
    console.error("[cart_quote_POST]", err);
    return withCors(req, new NextResponse("Internal Error", { status: 500 }));
  }
}
