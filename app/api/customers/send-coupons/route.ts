import { getStripe } from "@/lib/stripe";
import { getCouponSentTemplate } from "@/lib/email-templates";
import { sendMail } from "@/lib/mailer";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import mongoose from "mongoose";

export const runtime = "nodejs";

const MAX_EMAILS_PER_REQUEST = 500;

type SavedCouponDoc = { _id: unknown; title: string; description?: string; code: string };

export const POST = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const stripe = getStripe(ctx.tenant);
    const { Customer, SavedCoupon } = ctx.models;

    const body = await req.json();
    const { customerIds, couponId, promotionCodeId } = body;

    if (!Array.isArray(customerIds) || customerIds.length === 0) {
      return NextResponse.json(
        { error: "customerIds (array) is required" },
        { status: 400 }
      );
    }
    if (!couponId && !promotionCodeId) {
      return NextResponse.json(
        { error: "Either couponId (saved coupon) or promotionCodeId (Stripe) is required" },
        { status: 400 }
      );
    }
    if (couponId && promotionCodeId) {
      return NextResponse.json(
        { error: "Provide only one of couponId or promotionCodeId" },
        { status: 400 }
      );
    }

    if (customerIds.length > MAX_EMAILS_PER_REQUEST) {
      return NextResponse.json(
        { error: `Maximum ${MAX_EMAILS_PER_REQUEST} customers per request` },
        { status: 400 }
      );
    }

    let code: string;
    if (couponId) {
      if (!mongoose.Types.ObjectId.isValid(couponId)) {
        return NextResponse.json({ error: "Invalid couponId" }, { status: 400 });
      }
      const saved = await SavedCoupon.findById(couponId).lean() as SavedCouponDoc | null;
      if (!saved) {
        return NextResponse.json({ error: "Saved coupon not found" }, { status: 404 });
      }
      code = saved.code;
    } else {
      const promotionCode = await stripe.promotionCodes.retrieve(promotionCodeId);
      code = promotionCode.code || promotionCodeId;
    }

    const customers = await Customer.find({
      _id: { $in: customerIds },
    })
      .select("_id name email")
      .lean();

    const sent: string[] = [];
    const failed: { email: string; error: string }[] = [];

    for (const c of customers) {
      const email = c.email;
      if (!email) {
        failed.push({ email: "no-email", error: "Customer has no email" });
        continue;
      }
      try {
        const html = getCouponSentTemplate(c.name || "Customer", code);
        await sendMail(ctx.tenant, email, "Your exclusive promo code from Truly Didas", html);
        sent.push(email);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Send failed";
        failed.push({ email, error: message });
      }
    }

    return NextResponse.json(
      { sent: sent.length, failed: failed.length, failedDetails: failed },
      { status: 200 }
    );
  } catch (err) {
    console.error("[customers_send-coupons_POST]", err);
    return NextResponse.json(
      { error: "Failed to send coupon emails" },
      { status: 500 }
    );
  }
};

export const dynamic = "force-dynamic";
