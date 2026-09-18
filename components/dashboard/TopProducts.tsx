"use client";

import Image from "next/image";
import Link from "next/link";
import { Package } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TopProductItem } from "@/lib/analytics/types";
import DashboardEmpty from "./DashboardEmpty";
import { useMoney } from "@/components/providers/StoreConfigProvider";

interface TopProductsProps {
  products: TopProductItem[];
}

export default function TopProducts({ products }: TopProductsProps) {
  const { money: formatCad } = useMoney();

  return (
    <Card className="flex h-full flex-col rounded-2xl border-border shadow-sm shadow-foreground/[0.02]">
      <CardHeader className="flex shrink-0 flex-row items-center justify-between space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
        <CardTitle className="text-base font-semibold text-foreground">Top products</CardTitle>
        <Link href="/products" className="text-sm font-medium text-primary hover:underline">
          View products
        </Link>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto p-4 pt-3 sm:p-5 sm:pt-3">
        {products.length === 0 ? (
          <DashboardEmpty
            message="No sales in this period."
            action={
              <Link href="/products" className="text-sm font-medium text-primary hover:underline">
                View products
              </Link>
            }
          />
        ) : (
          <div className="space-y-1">
            {products.map((p, i) => {
              const row = (
                <div className="flex min-w-0 items-center gap-3 rounded-xl px-1.5 py-2 transition-colors hover:bg-accent">
                  <span className="w-5 shrink-0 text-xs font-medium text-muted-foreground">{i + 1}</span>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                    {p.image ? (
                      <Image src={p.image} alt="" width={36} height={36} className="h-full w-full object-cover" unoptimized />
                    ) : (
                      <Package className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{p.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground sm:text-sm">{p.quantitySold} sold</span>
                  <span className="w-20 shrink-0 text-right text-sm font-medium tabular-nums text-foreground">
                    {formatCad(p.revenue)}
                  </span>
                </div>
              );
              return p.productId ? (
                <Link key={`${p.title}-${i}`} href={`/products/${p.productId}`} className="block">
                  {row}
                </Link>
              ) : (
                <div key={`${p.title}-${i}`}>{row}</div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
