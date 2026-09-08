import Customer from "@/lib/models/Customer";
import Order from "@/lib/models/Order";
import Product from "@/lib/models/Product";
import { connectToDB } from "@/lib/mongoDB";
import { NextResponse } from "next/server";
import mongoose from "mongoose";

type CustomerEmailDoc = { email?: string } | null;

export const GET = async (_req: Request, props: { params: Promise<{ customerId: string }> }) => {
  const params = await props.params;
  try {
    await connectToDB();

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
