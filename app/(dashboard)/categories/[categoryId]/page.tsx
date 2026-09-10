"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

import CategoryForm, { type CategoryFormValues } from "@/components/categories/CategoryForm";
import DetailPageShell from "@/components/layout/DetailPageShell";
import Loader from "@/components/custom ui/Loader";
import Delete from "@/components/custom ui/Delete";
import { CategoryType } from "@/lib/types";

const CategoryDetails = () => {
  const params = useParams();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [categoryDetails, setCategoryDetails] = useState<CategoryType | null>(null);

  const getCategoryDetails = useCallback(async () => {
    try {
      const res = await fetch(`/api/categories/${params.categoryId}`, {
        method: "GET",
      });
      const data = await res.json();
      setCategoryDetails(data);
      setLoading(false);
    } catch (err) {
      console.log("[categoryId_GET]", err);
    }
  }, [params.categoryId]);

  useEffect(() => {
    getCategoryDetails();
  }, [getCategoryDetails]);

  const handleUpdateCategory = async (data: CategoryFormValues) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/categories/${params.categoryId}`, {
        method: "POST",
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setLoading(false);
        router.push("/categories");
      }
    } catch (err) {
      console.log("[updateCategory_POST]", err);
      alert("Failed to update category");
    }
  };

  return (
    <DetailPageShell
      title={loading ? "Category" : categoryDetails?.name ?? "Category"}
      subtitle={!loading ? "Edit category name and image." : undefined}
      backHref="/categories"
      actions={
        !loading && categoryDetails ? (
          <Delete item="category" id={categoryDetails._id} />
        ) : undefined
      }
    >
      {loading ? (
        <Loader />
      ) : (
        <CategoryForm
          initialData={categoryDetails}
          onSubmit={handleUpdateCategory}
        />
      )}
    </DetailPageShell>
  );
};

export default CategoryDetails;