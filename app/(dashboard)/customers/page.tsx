import Link from 'next/link'
import { DataTable } from '@/components/custom ui/DataTable'
import { columns } from '@/components/customers/CustomerColumns'
import { Button } from '@/components/ui/button'
import Customer from '@/lib/models/Customer'
import { connectToDB } from '@/lib/mongoDB'
import DashboardPageFrame from '@/components/layout/DashboardPageFrame'

const Customers = async () => {
  await connectToDB()

  const customers = JSON.parse(
    JSON.stringify(await Customer.find().sort({ totalSpent: -1, createdAt: "desc" }).lean())
  )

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