"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import CategoryForm, { type CategoryFormValues } from "@/components/categories/CategoryForm";
import DetailPageShell from "@/components/layout/DetailPageShell";
import Loader from "@/components/custom ui/Loader";

const CreateCategory = () => {
  const router = useRouter();

  const [loading, setLoading] = useState(false);

  const handleCreateCategory = async (data: CategoryFormValues) => {
    try {
      setLoading(true);
      const res = await fetch("/api/categories", {
        method: "POST",
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setLoading(false);
        router.push("/categories");
      }
    } catch (err) {
      console.log("[createCategory_POST]", err);
      alert("Failed to create category");
    }
  };

  return (
    <DetailPageShell
      title="New category"
      subtitle="Create a category for your catalog."
      backHref="/categories"
    >
      {loading ? <Loader /> : <CategoryForm onSubmit={handleCreateCategory} />}
    </DetailPageShell>
  );
};

export default CreateCategory;