import Customer from "@/lib/models/Customer";
import Order from "@/lib/models/Order";
import { getSessionFromRequest, unauthorizedJson } from "@/lib/admin-auth";
import { connectToDB } from "@/lib/mongoDB";

import { NextRequest, NextResponse } from "next/server";
import { format } from "date-fns";

export const GET = async (req: NextRequest) => {
  try {
    if (!getSessionFromRequest(req)) {
      return unauthorizedJson();
    }

    await connectToDB()

    const orders = await Order.find().sort({ createdAt: "desc" })

    const orderDetails = await Promise.all(orders.map(async (order) => {
      const customer = await Customer.findOne({ email: order.customerEmail })
      return {
        _id: order._id,
        customer: customer ? customer.name : "Unknown",
        email: customer ? customer.email : "Unknown",
        phone: order.shippingAddress ? order.shippingAddress.phone : "N/A",
        products: order.products.length,
        itemCount: order.products.reduce((sum: number, item: any) => sum + item.quantity, 0),
        totalAmount: order.totalAmount,
        paymentStatus: order.paymentStatus || "Pending",
        fulfillmentStatus: order.status,
        createdAt: format(order.createdAt, "MMM do, yyyy, HH:mm"),
        originalCreatedAt: order.createdAt,
      }
    }))

    return NextResponse.json(orderDetails, { status: 200 });
  } catch (err) {
    console.log("[orders_GET]", err)
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export const dynamic = "force-dynamic";
