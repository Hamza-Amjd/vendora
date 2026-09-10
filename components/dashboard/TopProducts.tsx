"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TopProductItem } from "@/lib/actions/dashboard";
import DashboardEmpty from "./DashboardEmpty";
import { useMoney } from "@/components/providers/StoreConfigProvider";

interface TopProductsProps {
  products: TopProductItem[];
}

export default function TopProducts({ products }: TopProductsProps) {
  const { money: formatCad } = useMoney();

  return (
    <Card className="rounded-xl border-slate-200 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
        <CardTitle className="text-base font-semibold text-slate-900">Top products</CardTitle>
        <Link href="/products" className="text-sm font-medium text-green-700 hover:underline">
          View products
        </Link>
      </CardHeader>
      <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
        {products.length === 0 ? (
          <DashboardEmpty
            message="No sales in this period."
            action={
              <Link href="/products" className="text-sm font-medium text-green-700 hover:underline">
                View products
              </Link>
            }
          />
        ) : (
          <div className="space-y-2">
            {products.map((p, i) => {
              const title = (
                <span className="min-w-0 truncate text-sm font-medium text-slate-900">
                  {p.title}
                </span>
              );
              return (
                <div
                  key={`${p.title}-${i}`}
                  className="flex flex-col gap-1 rounded-lg px-1 py-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-5 shrink-0 text-xs font-medium text-slate-400">{i + 1}</span>
                    {p.productId ? (
                      <Link href={`/products/${p.productId}`} className="min-w-0 truncate hover:underline">
                        {title}
                      </Link>
                    ) : (
                      title
                    )}
                  </div>
                  <div className="flex gap-2 pl-7 text-xs text-slate-500 sm:pl-0 sm:text-sm">
                    <span>{p.quantitySold} sold</span>
                    <span>{formatCad(p.revenue)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
