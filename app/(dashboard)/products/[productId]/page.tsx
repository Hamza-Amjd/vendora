"use client";

import Loader from "@/components/custom ui/Loader";
import DetailPageShell from "@/components/layout/DetailPageShell";
import ProductForm from "@/components/products/ProductForm";
import Delete from "@/components/custom ui/Delete";
import React, { useEffect, useState, useCallback, use } from "react";
import { ProductType } from "@/lib/types";

const ProductDetails = (props: { params: Promise<{ productId: string }> }) => {
  const params = use(props.params);
  const [loading, setLoading] = useState(true);
  const [productDetails, setProductDetails] = useState<ProductType | null>(null);

  const getProductDetails = useCallback(async () => {
    try {
      const res = await fetch(`/api/products/${params.productId}`, {
        method: "GET",
      });
      const data = await res.json();
      setProductDetails(data);
      setLoading(false);
    } catch (err) {
      console.log("[productId_GET]", err);
    }
  }, [params.productId]);

  useEffect(() => {
    getProductDetails();
  }, [getProductDetails]);

  const title = loading ? "Product" : productDetails?.title ?? "Product";

  return (
    <DetailPageShell
      title={title}
      subtitle={!loading ? "Edit product details, media, and pricing." : undefined}
      backHref="/products"
      actions={
        !loading && productDetails ? (
          <Delete item="product" id={productDetails._id} />
        ) : undefined
      }
    >
      {loading ? <Loader /> : <ProductForm initialData={productDetails} />}
    </DetailPageShell>
  );
};

export default ProductDetails;