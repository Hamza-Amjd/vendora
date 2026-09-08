import SavedCoupon from "@/lib/models/SavedCoupon";
import { connectToDB } from "@/lib/mongoDB";
import { NextRequest, NextResponse } from "next/server";

export const GET = async () => {
  try {
    await connectToDB();
    const coupons = await SavedCoupon.find().sort({ updatedAt: "desc" }).lean();
    const list = coupons.map((c) => ({
      _id: c._id?.toString(),
      title: c.title,
      description: c.description ?? "",
      code: c.code,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
    return NextResponse.json(list, { status: 200 });
  } catch (err) {
    console.error("[coupons_GET]", err);
    return NextResponse.json("Internal Server Error", { status: 500 });
  }
};

export const POST = async (req: NextRequest) => {
  try {
    await connectToDB();
    const body = await req.json();
    const { title, description, code } = body;
    if (!title || typeof code !== "string" || !code.trim()) {
      return NextResponse.json(
        { error: "title and code are required" },
        { status: 400 }
      );
    }
    const coupon = await SavedCoupon.create({
      title: String(title).trim(),
      description: description != null ? String(description).trim() : "",
      code: String(code).trim(),
    });
    return NextResponse.json(
      {
        _id: coupon._id.toString(),
        title: coupon.title,
        description: coupon.description ?? "",
        code: coupon.code,
        createdAt: coupon.createdAt,
        updatedAt: coupon.updatedAt,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[coupons_POST]", err);
    return NextResponse.json("Internal Server Error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";
