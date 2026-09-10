"use client";


import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";

import Loader from "@/components/custom ui/Loader";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/custom ui/DataTable";
import { getColumns, renderProductCard } from "@/components/products/ProductColumns";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import { ProductType } from "@/lib/types";
import DashboardPageFrame from "@/components/layout/DashboardPageFrame";

const Products = () => {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<ProductType[]>([]);
  const { region } = useMoney();
  const columns = useMemo(() => getColumns(region), [region]);

  const getProducts = async () => {
    try {
      const res = await fetch("/api/products", {
        method: "GET",
      });
      const data = await res.json();
      setProducts(data);
      setLoading(false);
    } catch (err) {
      console.log("[products_GET]", err);
    }
  };

  useEffect(() => {
    getProducts();
  }, []);

  return (
    <DashboardPageFrame
      title="Products"
      description="Browse and manage your product catalog."
      action={
        <Button
          className="bg-blue-1 text-white"
          onClick={() => router.push("/products/new")}
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Product
        </Button>
      }
    >
      {loading ? (
        <Loader />
      ) : (
        <DataTable
          columns={columns}
          data={products}
          searchKey="title"
          searchPlaceholder="Search products..."
          viewStorageKey="products"
          renderCard={(product) => renderProductCard(product, region)}
        />
      )}
    </DashboardPageFrame>
  );
};

export default Products;
