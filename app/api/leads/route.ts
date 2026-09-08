import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import Stripe from "stripe";

import { tryGetStripe } from "@/lib/stripe";

export const runtime = "nodejs";

async function createNewsletterPromoCode(stripe: Stripe, email: string): Promise<string | null> {
  try {
    const coupon = await stripe.coupons.create({
      percent_off: 10,
      duration: "once",
      name: "Newsletter 10% off first order",
      max_redemptions: 1,
      metadata: {
        source: "newsletter",
        email,
      },
    });

    const code = `WELCOME10-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const promotionCode = await stripe.promotionCodes.create({
      coupon: coupon.id,
      code,
      max_redemptions: 1,
      metadata: {
        source: "newsletter",
        email,
      },
    });

    return promotionCode.code;
  } catch (err) {
    console.error("[leads_newsletter_promo]", err);
    return null;
  }
}

export const POST = async (req: NextRequest) => {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Lead } = ctx.models;
    const { name, email, type } = await req.json();

    if (!email || !type) {
      return new NextResponse("Email and type are required", {
        status: 400,
      });
    }

    const existingLead = await Lead.findOne({ email, type });
    if (existingLead) {
      return withCors(req, NextResponse.json(
        { message: "Lead already exists", couponCode: null }, { status: 200 }));
    }

    const newLead = await Lead.create({
      name,
      email,
      type,
    });

    let couponCode: string | null = null;
    const isNewsletter =
      type === "newsletter" ||
      type === "newsletter_signup";

    if (isNewsletter) {
      const stripe = tryGetStripe(ctx.tenant);
      if (stripe) {
        couponCode = await createNewsletterPromoCode(stripe, email);
      } else {
        console.warn(`[leads] ${ctx.tenant.slug}: Stripe not configured, skipping coupon`);
      }
    }

    return withCors(req, NextResponse.json(
      { ...newLead.toObject(), couponCode }, { status: 201 }));
  } catch (err) {
    console.error("[leads_POST]", err);
    return new NextResponse("Internal Server Error", {
      status: 500,
    });
  }
};

export const GET = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Lead } = ctx.models;
    const leads = await Lead.find().sort({ createdAt: -1 });
    return withCors(req, NextResponse.json(leads, { status: 200 }));
  } catch (err) {
    console.error("[leads_GET]", err);
    return new NextResponse("Internal Server Error", {
      status: 500,
    });
  }
};

export const OPTIONS = async (req: NextRequest) => {
  return await withCors(req, new NextResponse(null, { status: 204 }));
};
