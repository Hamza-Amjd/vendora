"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LowStockProduct } from "@/lib/actions/dashboard";

interface LowStockProps {
  products: LowStockProduct[];
}

export default function LowStock({ products }: LowStockProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle>Low stock</CardTitle>
        <Link
          href="/products"
          className="text-sm font-medium text-primary hover:underline"
        >
          View products
        </Link>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <p className="text-sm text-muted-foreground">All products in stock.</p>
        ) : (
          <div className="space-y-2">
            {products.map((p) => (
              <Link
                key={p._id}
                href={`/products/${p._id}`}
                className="flex items-center justify-between rounded-lg border p-2 transition-colors hover:bg-muted/50"
              >
                <span className="truncate text-sm font-medium">{p.title}</span>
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
