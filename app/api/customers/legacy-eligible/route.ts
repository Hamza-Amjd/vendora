import Customer from "@/lib/models/Customer";
import { connectToDB } from "@/lib/mongoDB";
import { NextRequest, NextResponse } from "next/server";

export const GET = async (req: NextRequest) => {
  try {
    await connectToDB();

    const { searchParams } = new URL(req.url);
    const filter = searchParams.get("filter") || "withOrders";
    const n = Math.min(500, Math.max(1, parseInt(searchParams.get("n") || "50", 10)));
    const minSpent = Math.max(0, parseFloat(searchParams.get("minSpent") || "0"));

    let query: Record<string, unknown> = {};

    if (filter === "withOrders") {
      query = { totalOrders: { $gt: 0 } };
    } else if (filter === "topN") {
      // We'll sort and limit in the find
      query = { totalOrders: { $gt: 0 } };
    } else if (filter === "minSpent") {
      query = { totalSpent: { $gte: minSpent }, totalOrders: { $gt: 0 } };
    }

    let customers = await Customer.find(query)
      .select("_id name email totalOrders totalSpent")
      .sort({ totalSpent: -1 })
      .lean();

    if (filter === "topN") {
      customers = customers.slice(0, n);
    }

    const list = customers.map((c) => ({
      _id: c._id?.toString(),
      name: c.name,
      email: c.email,
      totalOrders: c.totalOrders ?? 0,
      totalSpent: c.totalSpent ?? 0,
    }));

    return NextResponse.json(list, { status: 200 });
  } catch (err) {
    console.error("[customers_legacy-eligible_GET]", err);
    return NextResponse.json("Internal Server Error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";
