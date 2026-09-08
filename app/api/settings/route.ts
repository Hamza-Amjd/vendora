import { NextRequest, NextResponse } from "next/server";
import { connectToDB } from "@/lib/mongoDB";
import Setting from "@/lib/models/Setting";

export const GET = async (req: NextRequest) => {
    try {
        await connectToDB();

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

        return NextResponse.json(settings, { status: 200 });
    } catch (err) {
        console.log("[settings_GET]", err);
        return new NextResponse("Internal Error", { status: 500 });
    }
};

export const POST = async (req: NextRequest) => {
    try {
        await connectToDB();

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

        return NextResponse.json(settings, { status: 200 });
    } catch (err) {
        console.log("[settings_POST]", err);
        return new NextResponse("Internal Error", { status: 500 });
    }
};

export const dynamic = "force-dynamic";
