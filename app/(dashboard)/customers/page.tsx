import Link from 'next/link'
import { DataTable } from '@/components/custom ui/DataTable'
import { columns } from '@/components/customers/CustomerColumns'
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
      <DataTable columns={columns} data={customers} searchKey='name'/>
    </DashboardPageFrame>
  )
}

export const dynamic = "force-dynamic";

export default Customers