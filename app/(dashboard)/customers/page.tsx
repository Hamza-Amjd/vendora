import Link from 'next/link'
import CustomersTable from '@/components/customers/CustomersTable'
import { Button } from '@/components/ui/button'
import DashboardPageFrame from '@/components/layout/DashboardPageFrame'
import { getSessionModels } from '@/lib/session-server'

const Customers = async () => {
  const scope = await getSessionModels()

  const customers = scope
    ? JSON.parse(
        JSON.stringify(
          await scope.models.Customer.find().sort({ totalSpent: -1, createdAt: "desc" }).lean()
        )
      )
    : []

  return (
    <DashboardPageFrame
      title='Customers'
      description='Review customer history and engagement.'
      action={
        <Button asChild variant="outline" size="sm">
          <Link href="/customers/send-coupons">Send coupons</Link>
        </Button>
      }
    >
      <CustomersTable data={customers} />
    </DashboardPageFrame>
  )
}

export const dynamic = "force-dynamic";

export default Customers