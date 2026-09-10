"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { columns, renderCategoryCard } from "@/components/categories/CategoryColumns";
import { DataTable } from "@/components/custom ui/DataTable";
import { Button } from "@/components/ui/button";
import Loader from "@/components/custom ui/Loader";
import DashboardPageFrame from "@/components/layout/DashboardPageFrame";

const Categories = () => {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);

  const getCategories = async () => {
    try {
      const res = await fetch("/api/categories", {
        method: "GET",
      });
      const data = await res.json();
      setCategories(data);
      setLoading(false);
    } catch (err) {
      console.log("[categories_GET]", err);
    }
  };

  useEffect(() => {
    getCategories();
  }, []);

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
          columns={columns}
          data={categories}
          searchKey="name"
          searchPlaceholder="Search categories..."
          viewStorageKey="categories"
          renderCard={renderCategoryCard}
        />
      )}
    </DashboardPageFrame>
  );
};

export default Categories;