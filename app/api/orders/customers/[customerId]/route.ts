import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import mongoose from "mongoose";

type CustomerEmailDoc = { email?: string } | null;

export const GET = async (req: NextRequest, props: { params: Promise<{ customerId: string }> }) => {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Customer, Order, Product } = ctx.models;

    const { customerId } = params;
    let customerEmail: string | null = null;

    if (mongoose.Types.ObjectId.isValid(customerId)) {
      const customer = await Customer.findById(customerId).select("email").lean() as CustomerEmailDoc;
      customerEmail = customer?.email ?? null;
    }
    if (!customerEmail) {
      return NextResponse.json([], { status: 200 });
    }

    const orders = await Order.find({ customerEmail })
      .populate({ path: "products.product", model: Product })
      .sort({ createdAt: "desc" })
      .lean();

    return NextResponse.json(orders, { status: 200 });
  } catch (err) {
    console.error("[orders_customers_customerId_GET]", err);
    return NextResponse.json("Internal Server Error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";
