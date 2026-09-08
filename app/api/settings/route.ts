import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
export const GET = async (req: NextRequest) => {
    try {
        const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Setting } = ctx.models;

        let settings = await Setting.findOne();

        // If no settings exist, create a default one
        if (!settings) {
            settings = await Setting.create({
                bannerMessage: "🚚 We are currently on vacation. All orders placed now will be shipped soon.",
                showBanner: false,
                siteRating: 4.9,
                siteReviewCount: 120,
                checkoutMethod: "stripe",
                manualPaymentInstructions: "",
                pantryClubPlanName: "Pantry Club",
                pantryClubPrice: 0,
            });
        }

        return withCors(req, NextResponse.json(settings, { status: 200 }));
    } catch (err) {
        console.log("[settings_GET]", err);
        return withCors(req, new NextResponse("Internal Error", { status: 500 }));
    }
};

export const OPTIONS = async (req: NextRequest) =>
    withCors(req, new NextResponse(null, { status: 204 }));

export const POST = async (req: NextRequest) => {
    try {
        const auth = requireAdmin(req);
        if (auth.error) return auth.error;
        const { ctx, error } = await requireTenantContext(req);
        if (error) return error;
        const { Setting } = ctx.models;

        const {
            bannerMessage,
            showBanner,
            expectedShipDateDefault,
            siteRating,
            siteReviewCount,
            checkoutMethod,
            manualPaymentInstructions,
            pantryClubPlanName,
            pantryClubPrice,
        } = await req.json();

        let settings = await Setting.findOne();

        if (settings) {
            settings.bannerMessage = bannerMessage;
            settings.showBanner = showBanner;
            settings.expectedShipDateDefault = expectedShipDateDefault;
            if (siteRating !== undefined) settings.siteRating = siteRating;
            if (siteReviewCount !== undefined) settings.siteReviewCount = siteReviewCount;
            if (checkoutMethod !== undefined) settings.checkoutMethod = checkoutMethod;
            if (manualPaymentInstructions !== undefined) settings.manualPaymentInstructions = manualPaymentInstructions;
            if (pantryClubPlanName !== undefined) settings.pantryClubPlanName = pantryClubPlanName;
            if (pantryClubPrice !== undefined) settings.pantryClubPrice = pantryClubPrice;
            settings.updatedAt = Date.now();
            await settings.save();
        } else {
            settings = await Setting.create({
                bannerMessage,
                showBanner,
                expectedShipDateDefault,
                siteRating: siteRating ?? 4.9,
                siteReviewCount: siteReviewCount ?? 120,
                checkoutMethod: checkoutMethod ?? "stripe",
                manualPaymentInstructions: manualPaymentInstructions ?? "",
                pantryClubPlanName: pantryClubPlanName ?? "Pantry Club",
                pantryClubPrice: pantryClubPrice ?? 0,
            });
        }

        return withCors(req, NextResponse.json(settings, { status: 200 }));
    } catch (err) {
        console.log("[settings_POST]", err);
        return withCors(req, new NextResponse("Internal Error", { status: 500 }));
    }
};

export const dynamic = "force-dynamic";
