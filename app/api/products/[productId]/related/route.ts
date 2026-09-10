import { NextRequest, NextResponse } from "next/server";

import { requireTenantContext, withCors } from "@/lib/tenant-context";
export const GET = async (req: NextRequest, props: { params: Promise<{ productId: string }> }) => {
  const params = await props.params;
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Product } = ctx.models;
    const product = await Product.findById(params.productId)

    if (!product) {
      return new NextResponse(JSON.stringify({ message: "Product not found" }), { status: 404 })
    }

    const relatedQuery: Record<string, unknown> = {
      $or: [
        { category: product.category },
        { collections: { $in: product.collections }}
      ],
      _id: { $ne: product._id }
    };
    if (product.type && product.type !== "standard") {
      relatedQuery.type = product.type;
    }

    const relatedProducts = await Product.find(relatedQuery);

    if (!relatedProducts) {
      return new NextResponse(JSON.stringify({ message: "No related products found" }), { status: 404 })
    }

    return NextResponse.json(relatedProducts, { status: 200 })
  } catch (err) {
    console.log("[related_GET", err)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const dynamic = "force-dynamic";
