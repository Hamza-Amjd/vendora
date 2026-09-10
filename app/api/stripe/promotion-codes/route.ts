import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { getStripe } from "@/lib/stripe";
import { requireTenantContext } from "@/lib/tenant-context";
import { formatMoney, fromMinorUnits } from "@/lib/currency";
import { getStoreConfig } from "@/lib/store-config";

export const runtime = "nodejs";

export const GET = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;

    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const stripe = getStripe(ctx.tenant);
    const { region } = await getStoreConfig(ctx);

    const promotionCodes = await stripe.promotionCodes.list({
      active: true,
      limit: 100,
      expand: ["data.coupon"],
    });

    const list = promotionCodes.data.map((pc) => {
      const coupon = pc.coupon as { id: string; percent_off?: number; amount_off?: number; currency?: string; name?: string };
      let description = pc.code || pc.id;
      if (coupon) {
        if (coupon.percent_off) {
          description = `${pc.code} (${coupon.percent_off}% off)`;
        } else if (coupon.amount_off) {
          // The coupon carries its own currency; fall back to the store's.
          const currency = coupon.currency?.toUpperCase() || region.currency;
          const amount = fromMinorUnits(coupon.amount_off, currency);
          description = `${pc.code} (${formatMoney(amount, { ...region, currency })} off)`;
        } else if (coupon.name) {
          description = `${pc.code} – ${coupon.name}`;
        }
      }
      return {
        id: pc.id,
        code: pc.code,
        description,
        coupon: coupon
          ? {
              id: coupon.id,
              percent_off: coupon.percent_off,
              amount_off: coupon.amount_off,
              currency: coupon.currency,
              name: coupon.name,
            }
          : null,
      };
    });

    return NextResponse.json(list, { status: 200 });
  } catch (err) {
    console.error("[stripe_promotion-codes_GET]", err);
    return NextResponse.json(
      { error: "Failed to list promotion codes" },
      { status: 500 }
    );
  }
};

export const dynamic = "force-dynamic";
