import { getSessionFromRequest, unauthorizedJson } from "@/lib/admin-auth";
import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
export async function GET(req: NextRequest) {
  try {
    if (!getSessionFromRequest(req)) {
      return unauthorizedJson();
    }

    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Order } = ctx.models;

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
