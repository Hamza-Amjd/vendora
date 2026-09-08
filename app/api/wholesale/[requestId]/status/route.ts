import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import mongoose from "mongoose";

const OBJECT_ID_LEN = 24;
const SHORT_ID_LEN = 6;

function isValidObjectId(str: string): boolean {
  return (str.length === OBJECT_ID_LEN &&
  /^[a-f0-9]{24}$/i.test(str) && mongoose.Types.ObjectId.isValid(str));
}

export async function GET(req: NextRequest, props: { params: Promise<{ requestId: string }> }) {
  const params = await props.params;
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { WholesaleRequest } = ctx.models;

    const requestIdRaw = typeof params.requestId === "string" ? params.requestId : String(params.requestId);
    const requestId = requestIdRaw.replace(/^#/, "").trim();

    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email");
    if (!email || !email.trim()) {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    let request: any = null;

    if (isValidObjectId(requestId)) {
      request = await WholesaleRequest.findById(requestId).select(
        "email status orderTotal submittedAt products"
      );
    } else {
      const shortCode = requestId.length >= SHORT_ID_LEN
        ? requestId.slice(-SHORT_ID_LEN).toUpperCase()
        : requestId.toUpperCase();
      if (shortCode.length === SHORT_ID_LEN) {
        const idStr = { $toString: "$_id" };
        request = await WholesaleRequest.findOne({
          $expr: {
            $eq: [
              {
                $toUpper: {
                  $substr: [
                    idStr,
                    { $subtract: [{ $strLenCP: idStr }, SHORT_ID_LEN] },
                    SHORT_ID_LEN,
                  ],
                },
              },
              shortCode,
            ],
          },
        }).select("email status orderTotal submittedAt products");
      }
    }

    if (!request) {
      return NextResponse.json(
        { error: "Wholesale request not found" },
        { status: 404 }
      );
    }

    if (request.email?.toLowerCase().trim() !== email.toLowerCase().trim()) {
      return NextResponse.json(
        { error: "Wholesale request not found" },
        { status: 404 }
      );
    }

    const productsSummary = (request.products || []).map((p: any) => ({
      productName: p.productName,
      quantity: p.quantity,
      unitPrice: p.unitPrice,
      totalPrice: p.totalPrice,
    }));

    return NextResponse.json({
      status: request.status,
      orderTotal: request.orderTotal,
      submittedAt: request.submittedAt,
      productsSummary,
    });
  } catch (error: any) {
    console.error("Error fetching wholesale request status:", error);
    return NextResponse.json(
      { error: "Failed to fetch wholesale request status" },
      { status: 500 }
    );
  }
}
