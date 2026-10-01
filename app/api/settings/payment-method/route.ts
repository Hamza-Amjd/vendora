import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { invalidateStoreConfig, normalizeStoreConfig } from "@/lib/store-config";
import { isStripeConfigured } from "@/lib/stripe";

export const OPTIONS = async (req: NextRequest) =>
  withCors(req, new NextResponse(null, { status: 204 }));

export const GET = async (req: NextRequest) => {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Setting } = ctx.models;

    let settings = await Setting.findOne();
    if (!settings) {
      settings = await Setting.create({
        checkoutMethod: "stripe",
        manualPaymentInstructions: "",
      });
    }

    const config = normalizeStoreConfig(settings);
    const stripeReady = isStripeConfigured(ctx.tenant);

    return withCors(
      req,
      NextResponse.json(
        {
          checkoutMethod: config.checkoutMethod,
          manualPaymentInstructions: settings.manualPaymentInstructions || "",
          isStripeConfigured: stripeReady,
          currency: config.region.currency,
        },
        { status: 200 }
      )
    );
  } catch (err) {
    console.error("[payment_method_GET]", err);
    return withCors(req, new NextResponse("Internal Error", { status: 500 }));
  }
};

export const POST = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Setting } = ctx.models;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return withCors(
        req,
        NextResponse.json({ message: "Invalid payload" }, { status: 400 })
      );
    }

    const update: Record<string, unknown> = { updatedAt: new Date() };

    if (body.checkoutMethod !== undefined) {
      update.checkoutMethod = body.checkoutMethod === "manual" ? "manual" : "stripe";
    }

    if (typeof body.manualPaymentInstructions === "string") {
      update.manualPaymentInstructions = body.manualPaymentInstructions;
    }

    const settings = await Setting.findOneAndUpdate(
      {},
      { $set: update },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    invalidateStoreConfig(ctx.tenant.slug);
    const stripeReady = isStripeConfigured(ctx.tenant);
    const config = normalizeStoreConfig(settings);

    return withCors(
      req,
      NextResponse.json(
        {
          success: true,
          checkoutMethod: config.checkoutMethod,
          manualPaymentInstructions: settings.manualPaymentInstructions || "",
          isStripeConfigured: stripeReady,
          message: `Payment method switched to ${
            config.checkoutMethod === "manual" ? "Manual E-Payment" : "Stripe"
          }`,
        },
        { status: 200 }
      )
    );
  } catch (err) {
    console.error("[payment_method_POST]", err);
    return withCors(req, new NextResponse("Internal Error", { status: 500 }));
  }
};

export const dynamic = "force-dynamic";
