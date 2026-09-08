import { CustomerDetailsClient } from "@/components/customers/CustomerDetailsClient";
import { notFound } from "next/navigation";

const getCustomer = async (customerId: string) => {
  const base = process.env.ADMIN_DASHBOARD_URL || "";
  const res = await fetch(`${base}/api/customers/${customerId}`, {
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json();
};

export default async function CustomerDetailPage(
  props: {
    params: Promise<{ customerId: string }>;
  }
) {
  const params = await props.params;
  const { customerId } = params;
  const data = await getCustomer(customerId);
  if (!data?.customer) notFound();

  return <CustomerDetailsClient customer={data.customer} orders={data.orders || []} />;
}
