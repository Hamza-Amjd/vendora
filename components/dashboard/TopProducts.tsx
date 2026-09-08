"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TopProductItem } from "@/lib/actions/dashboard";

const formatCad = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 2,
  }).format(n);

interface TopProductsProps {
  products: TopProductItem[];
}

export default function TopProducts({ products }: TopProductsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Top products</CardTitle>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No sales in this period.
          </p>
        ) : (
          <div className="space-y-3">
            {products.map((p, i) => (
              <div
                key={`${p.title}-${i}`}
                className="flex items-center justify-between gap-2"
              >
                {p.productId ? (
                  <Link
                    href={`/products/${p.productId}`}
                    className="truncate text-sm font-medium hover:underline"
                  >
                    {p.title}
                  </Link>
                ) : (
                  <span className="truncate text-sm font-medium">{p.title}</span>
                )}
                <div className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                  <span>{p.quantitySold} sold</span>
                  <span>{formatCad(p.revenue)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
