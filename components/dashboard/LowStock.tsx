"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LowStockProduct } from "@/lib/analytics/types";
import DashboardEmpty from "./DashboardEmpty";

interface LowStockProps {
  products: LowStockProduct[];
}

export default function LowStock({ products }: LowStockProps) {
  return (
    <Card className="flex h-full flex-col rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
      <CardHeader className="flex shrink-0 flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
        <CardTitle className="text-base font-semibold text-foreground">Low stock</CardTitle>
        <Link href="/products" className="text-sm font-medium text-primary hover:underline">
          View products
        </Link>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto p-4 pt-3 sm:p-5 sm:pt-3">
        {products.length === 0 ? (
          <DashboardEmpty
            message="All products in stock."
            action={
              <Link href="/products" className="text-sm font-medium text-primary hover:underline">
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
                className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-accent"
              >
                <span className="truncate text-sm font-medium text-foreground">{p.title}</span>
                <span
                  className={`shrink-0 text-sm font-medium ${p.stock === 0 ? "text-destructive" : "text-warning"}`}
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
