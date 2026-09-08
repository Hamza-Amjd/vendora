import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { requireTenantContext, withCors } from "@/lib/tenant-context";

export async function OPTIONS(req: NextRequest) {
  return withCors(req, NextResponse.json({}));
}

export async function POST(req: NextRequest) {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const stripe = getStripe(ctx.tenant);
    const { amount } = await req.json();
    // console.log("🚀 ~ POST ~ customer:", customer)
    // const ephemeralKey = await stripe.ephemeralKeys.create(
    //   {customer: customer.id},
    //   {apiVersion: '2024-06-20'}
    // );
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount * 100,
      currency: 'cad',
      payment_method_types: ["card"],
    })

    return withCors(req, NextResponse.json({
      paymentIntent: paymentIntent.client_secret,
      // ephemeralKey: ephemeralKey.secret,
    }));
  }
  catch (err) {
    console.log("[checkout_POST]", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
