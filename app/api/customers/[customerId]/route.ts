import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import mongoose from "mongoose";

type CustomerDoc = {
  _id: mongoose.Types.ObjectId;
  name?: string;
  email?: string;
  phone?: string;
  address?: Record<string, unknown>;
  orders?: mongoose.Types.ObjectId[];
  totalOrders?: number;
  totalSpent?: number;
  createdAt?: Date;
  updatedAt?: Date;
};

export const GET = async (req: NextRequest, props: { params: Promise<{ customerId: string }> }) => {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Customer, Order, Product } = ctx.models;

    const { customerId } = params;
    if (!customerId || !mongoose.Types.ObjectId.isValid(customerId)) {
      return NextResponse.json(
        { error: "Invalid customer ID" },
        { status: 400 }
      );
    }

    const customer = await Customer.findById(customerId).lean() as CustomerDoc | null;
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const orderIds = customer.orders ?? [];
    const orders =
      orderIds.length > 0
        ? await Order.find({ _id: { $in: orderIds } })
          .populate({ path: "products.product", model: Product })
          .sort({ createdAt: "desc" })
          .lean()
        : [];

    return NextResponse.json(
      { customer: { ...customer, _id: customer._id?.toString() }, orders },
      { status: 200 }
    );
  } catch (err) {
    console.error("[customers_customerId_GET]", err);
    return NextResponse.json("Internal Server Error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";
