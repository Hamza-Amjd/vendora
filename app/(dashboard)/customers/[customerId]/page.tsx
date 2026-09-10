import { CustomerDetailsClient } from "@/components/customers/CustomerDetailsClient";
import { getSessionModels } from "@/lib/session-server";
import mongoose from "mongoose";
import { notFound } from "next/navigation";

type CustomerDoc = {
  _id: mongoose.Types.ObjectId;
  orders?: mongoose.Types.ObjectId[];
};

const getCustomer = async (customerId: string) => {
  if (!customerId || !mongoose.Types.ObjectId.isValid(customerId)) {
    return null;
  }

  const scope = await getSessionModels();
  if (!scope) return null;

  const { Customer, Order, Product } = scope.models;
  const customer = (await Customer.findById(customerId).lean()) as CustomerDoc | null;
  if (!customer) return null;

  const orderIds = customer.orders ?? [];
  const orders =
    orderIds.length > 0
      ? await Order.find({ _id: { $in: orderIds } })
          .populate({ path: "products.product", model: Product })
          .sort({ createdAt: "desc" })
          .lean()
      : [];

  return JSON.parse(
    JSON.stringify({
      customer: { ...customer, _id: customer._id.toString() },
      orders,
    })
  );
};

export default async function CustomerDetailPage(props: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await props.params;
  const data = await getCustomer(customerId);
  if (!data?.customer) notFound();

  return <CustomerDetailsClient customer={data.customer} orders={data.orders || []} />;
}

export const dynamic = "force-dynamic";
