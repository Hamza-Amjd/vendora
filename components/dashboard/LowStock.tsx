"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LowStockProduct } from "@/lib/actions/dashboard";
import DashboardEmpty from "./DashboardEmpty";

interface LowStockProps {
  products: LowStockProduct[];
}

export default function LowStock({ products }: LowStockProps) {
  return (
    <Card className="rounded-xl border-slate-200 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
        <CardTitle className="text-base font-semibold text-slate-900">Low stock</CardTitle>
        <Link href="/products" className="text-sm font-medium text-green-700 hover:underline">
          View products
        </Link>
      </CardHeader>
      <CardContent className="p-4 pt-3 sm:p-5 sm:pt-3">
        {products.length === 0 ? (
          <DashboardEmpty
            message="All products in stock."
            action={
              <Link href="/products" className="text-sm font-medium text-green-700 hover:underline">
                View products
              </Link>
            }
          />
        ) : (
          <div className="space-y-2">
            {products.map((p) => (
              <Link
                key={p._id}
                href={`/products/${p._id}`}
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 transition-colors hover:bg-slate-50"
              >
                <span className="truncate text-sm font-medium text-slate-900">{p.title}</span>
                <span
                  className={`shrink-0 text-sm font-medium ${p.stock === 0 ? "text-red-600" : "text-amber-600"}`}
                >
                  {p.stock} left
                </span>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
