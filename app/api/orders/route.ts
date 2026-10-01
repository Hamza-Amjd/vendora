import { getSessionFromRequest, unauthorizedJson } from "@/lib/admin-auth";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { format } from "date-fns";

export const GET = async (req: NextRequest) => {
  try {
    if (!getSessionFromRequest(req)) {
      return unauthorizedJson();
    }

    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Customer, Order } = ctx.models;
    const orders = await Order.find().sort({ createdAt: "desc" }).lean();

    // One batch lookup instead of one Customer.findOne() per order - this
    // endpoint used to issue N+1 queries (N orders => N+1 round trips).
    const emails = Array.from(
      new Set(orders.map((o: any) => o.customerEmail).filter(Boolean))
    );
    const customers = emails.length
      ? await Customer.find({ email: { $in: emails } })
          .select("email name")
          .lean()
      : [];
    const customerByEmail = new Map(customers.map((c: any) => [c.email, c]));

    const orderDetails = orders.map((order: any) => {
      const customer = customerByEmail.get(order.customerEmail);
      return {
        _id: order._id,
        customer: customer ? customer.name : "Unknown",
        email: customer ? customer.email : "Unknown",
        phone: order.shippingAddress ? order.shippingAddress.phone : "N/A",
        products: order.products.length,
        itemCount: order.products.reduce((sum: number, item: any) => sum + item.quantity, 0),
        totalAmount: order.totalAmount,
        paymentStatus: order.paymentStatus || "Pending",
        paymentMethod: order.paymentMethod || "Stripe",
        hasPaymentProof: Boolean(order.paymentProofUrl),
        fulfillmentStatus: order.status,
        createdAt: format(order.createdAt, "MMM do, yyyy, HH:mm"),
        originalCreatedAt: order.createdAt,
      };
    });

    return NextResponse.json(orderDetails, { status: 200 });
  } catch (err) {
    console.log("[orders_GET]", err)
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export const dynamic = "force-dynamic";
