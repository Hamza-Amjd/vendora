import { NextRequest, NextResponse } from "next/server";
import { connectToDB } from "@/lib/mongoDB";
import Lead from "@/lib/models/Lead";
import { stripe } from "@/lib/stripe";

export const runtime = "nodejs";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

async function createNewsletterPromoCode(email: string): Promise<string | null> {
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
    await connectToDB();
    const { name, email, type } = await req.json();

    if (!email || !type) {
      return new NextResponse("Email and type are required", {
        status: 400,
        headers: corsHeaders,
      });
    }

    const existingLead = await Lead.findOne({ email, type });
    if (existingLead) {
      return NextResponse.json(
        { message: "Lead already exists", couponCode: null },
        { status: 200, headers: corsHeaders }
      );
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
      couponCode = await createNewsletterPromoCode(email);
    }

    return NextResponse.json(
      { ...newLead.toObject(), couponCode },
      { status: 201, headers: corsHeaders }
    );
  } catch (err) {
    console.error("[leads_POST]", err);
    return new NextResponse("Internal Server Error", {
      status: 500,
      headers: corsHeaders,
    });
  }
};

export const GET = async () => {
  try {
    await connectToDB();
    const leads = await Lead.find().sort({ createdAt: -1 });
    return NextResponse.json(leads, { status: 200, headers: corsHeaders });
  } catch (err) {
    console.error("[leads_GET]", err);
    return new NextResponse("Internal Server Error", {
      status: 500,
      headers: corsHeaders,
    });
  }
};

export const OPTIONS = async () => {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
};
