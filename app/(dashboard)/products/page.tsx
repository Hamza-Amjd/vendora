"use client";


import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";

import Loader from "@/components/custom ui/Loader";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/custom ui/DataTable";
import BulkDeleteButton from "@/components/custom ui/BulkDeleteButton";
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

  const getProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products", {
        method: "GET",
        cache: "no-store",
      });
      const data = await res.json();
      setProducts(data);
      setLoading(false);
    } catch (err) {
      console.log("[products_GET]", err);
    }
  }, []);

  useEffect(() => {
    getProducts();
  }, [getProducts]);

  const handleBulkDelete = useCallback(
    async (selected: ProductType[], clearSelection: () => void) => {
      const results = await Promise.allSettled(
        selected.map((p) => fetch(`/api/products/${p._id}`, { method: "DELETE" }))
      );
      const failed = results.filter((r) => r.status === "rejected" || (r.status === "fulfilled" && !r.value.ok));
      if (failed.length > 0) {
        toast.error(`${failed.length} of ${selected.length} product(s) could not be deleted`);
      } else {
        toast.success(`${selected.length} product${selected.length === 1 ? "" : "s"} deleted`);
      }
      clearSelection();
      await getProducts();
    },
    [getProducts]
  );

  return (
    <DashboardPageFrame
      title="Products"
      description="Browse and manage your product catalog."
      action={
        <Button onClick={() => router.push("/products/new")}>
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
          enableRowSelection
          getRowId={(p) => p._id}
          bulkActions={(selected, clear) => (
            <BulkDeleteButton
              count={selected.length}
              itemLabel="product"
              onConfirm={() => handleBulkDelete(selected, clear)}
            />
          )}
        />
      )}
    </DashboardPageFrame>
  );
};

export default Products;
