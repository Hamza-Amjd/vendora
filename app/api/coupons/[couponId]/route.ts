import SavedCoupon from "@/lib/models/SavedCoupon";
import { connectToDB } from "@/lib/mongoDB";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

type CouponDoc = {
  _id: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  code: string;
  createdAt?: Date;
  updatedAt?: Date;
};

export const GET = async (_req: Request, props: { params: Promise<{ couponId: string }> }) => {
  const params = await props.params;
  try {
    await connectToDB();
    if (!mongoose.Types.ObjectId.isValid(params.couponId)) {
      return NextResponse.json({ error: "Invalid coupon ID" }, { status: 400 });
    }
    const coupon = await SavedCoupon.findById(params.couponId).lean() as CouponDoc | null;
    if (!coupon) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }
    return NextResponse.json({
      _id: coupon._id.toString(),
      title: coupon.title,
      description: coupon.description ?? "",
      code: coupon.code,
      createdAt: coupon.createdAt,
      updatedAt: coupon.updatedAt,
    });
  } catch (err) {
    console.error("[coupons_couponId_GET]", err);
    return NextResponse.json("Internal Server Error", { status: 500 });
  }
};

export const PATCH = async (req: NextRequest, props: { params: Promise<{ couponId: string }> }) => {
  const params = await props.params;
  try {
    await connectToDB();
    if (!mongoose.Types.ObjectId.isValid(params.couponId)) {
      return NextResponse.json({ error: "Invalid coupon ID" }, { status: 400 });
    }
    const body = await req.json();
    const updates: { title?: string; description?: string; code?: string } = {};
    if (body.title !== undefined) updates.title = String(body.title).trim();
    if (body.description !== undefined)
      updates.description = String(body.description).trim();
    if (body.code !== undefined) updates.code = String(body.code).trim();
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }
    const coupon = await SavedCoupon.findByIdAndUpdate(
      params.couponId,
      { ...updates, updatedAt: new Date() },
      { new: true }
    ).lean() as CouponDoc | null;
    if (!coupon) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }
    return NextResponse.json({
      _id: coupon._id.toString(),
      title: coupon.title,
      description: coupon.description ?? "",
      code: coupon.code,
      createdAt: coupon.createdAt,
      updatedAt: coupon.updatedAt,
    });
  } catch (err) {
    console.error("[coupons_couponId_PATCH]", err);
    return NextResponse.json("Internal Server Error", { status: 500 });
  }
};

export const DELETE = async (_req: Request, props: { params: Promise<{ couponId: string }> }) => {
  const params = await props.params;
  try {
    await connectToDB();
    if (!mongoose.Types.ObjectId.isValid(params.couponId)) {
      return NextResponse.json({ error: "Invalid coupon ID" }, { status: 400 });
    }
    const result = await SavedCoupon.findByIdAndDelete(params.couponId);
    if (!result) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error("[coupons_couponId_DELETE]", err);
    return NextResponse.json("Internal Server Error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";
