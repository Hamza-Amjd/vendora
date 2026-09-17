"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { getCategoryColumns, renderCategoryCard } from "@/components/categories/CategoryColumns";
import { DataTable } from "@/components/custom ui/DataTable";
import { Button } from "@/components/ui/button";
import Loader from "@/components/custom ui/Loader";
import DashboardPageFrame from "@/components/layout/DashboardPageFrame";
import { useStoreConfig } from "@/components/providers/StoreConfigProvider";
import { isProductFieldEnabled } from "@/lib/product-fields";
import { PRODUCT_KIND_LABELS, PRODUCT_KINDS, type ProductKind } from "@/lib/product-kind";
import { CategoryType } from "@/lib/types";

const Categories = () => {
  const router = useRouter();
  const { productFields } = useStoreConfig();
  const typedCatalog = isProductFieldEnabled(productFields, "productType");

  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<CategoryType[]>([]);
  const [typeFilter, setTypeFilter] = useState<"all" | ProductKind>("all");

  const getCategories = async () => {
    try {
      const qs = typedCatalog && typeFilter !== "all" ? `?type=${encodeURIComponent(typeFilter)}` : "";
      const res = await fetch(`/api/categories${qs}`, {
        method: "GET",
      });
      const data = await res.json();
      setCategories(Array.isArray(data) ? data : []);
      setLoading(false);
    } catch (err) {
      console.log("[categories_GET]", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    getCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typedCatalog, typeFilter]);

  return (
    <DashboardPageFrame
      title="Categories"
      description="Group products into browseable collections."
      action={
        <Button className="bg-blue-1 text-white" onClick={() => router.push("/categories/new")}>
          <Plus className="h-4 w-4 mr-2" />
          Create Category
        </Button>
      }
    >
      {loading ? (
        <Loader />
      ) : (
        <DataTable
          columns={getCategoryColumns(typedCatalog)}
          data={categories}
          searchKey="name"
          searchPlaceholder="Search categories..."
          viewStorageKey="categories"
          renderCard={(category) => renderCategoryCard(category, typedCatalog)}
          toolbar={
            typedCatalog ? (
              <label className="flex items-center gap-2 text-sm text-slate-600">
                Filter
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as "all" | ProductKind)}
                  className="h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground"
                >
                  <option value="all">All</option>
                  {PRODUCT_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {PRODUCT_KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
              </label>
            ) : undefined
          }
        />
      )}
    </DashboardPageFrame>
  );
};

export default Categories;
