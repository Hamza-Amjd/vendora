import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
export const GET = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { SavedCoupon } = ctx.models;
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
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { SavedCoupon } = ctx.models;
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
