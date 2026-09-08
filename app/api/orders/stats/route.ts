import Order from "@/lib/models/Order";
import { getSessionFromRequest, unauthorizedJson } from "@/lib/admin-auth";
import { connectToDB } from "@/lib/mongoDB";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    if (!getSessionFromRequest(req)) {
      return unauthorizedJson();
    }

    await connectToDB();

    const [total, pending, processing, shipped, delivered, cancelled, returned, paid, paymentPending, refunded, failed] =
      await Promise.all([
        Order.countDocuments(),
        Order.countDocuments({ status: "Pending" }),
        Order.countDocuments({ status: "Processing" }),
        Order.countDocuments({ status: "Shipped" }),
        Order.countDocuments({ status: "Delivered" }),
        Order.countDocuments({ status: "Cancelled" }),
        Order.countDocuments({ status: "Returned" }),
        Order.countDocuments({ paymentStatus: "Paid" }),
        Order.countDocuments({ paymentStatus: "Pending" }),
        Order.countDocuments({ paymentStatus: "Refunded" }),
        Order.countDocuments({ paymentStatus: "Failed" }),
      ]);

    return NextResponse.json({
      total,
      fulfillment: { pending, processing, shipped, delivered, cancelled, returned },
      payment: { paid, paymentPending, refunded, failed },
    });
  } catch (err) {
    console.error("[orders_stats]", err);
    return NextResponse.json({ error: "Failed to fetch order stats" }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
