import { SubscriptionDetailsClient } from "@/components/pantry-club/SubscriptionDetailsClient"

const SubscriptionDetails = async (props: { params: Promise<{ id: string }> }) => {
  const params = await props.params;
  const res = await fetch(`${process.env.ADMIN_DASHBOARD_URL}/api/subscriptions/${params.id}`, {
    cache: "no-store"
  })
  const { subscriptionDetails } = await res.json()

  return <SubscriptionDetailsClient subscription={subscriptionDetails} />
}

export default SubscriptionDetails
