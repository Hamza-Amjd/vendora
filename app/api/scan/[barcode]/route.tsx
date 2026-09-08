import { NextRequest, NextResponse } from "next/server";

import { requireTenantContext, withCors } from "@/lib/tenant-context";
export const GET = async (req: NextRequest, props: { params: Promise<{ barcode: string }> }) => {
  const params = await props.params;
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Product } = ctx.models;
    console.log(params.barcode)
    let searchedProducts = await Product.find({ barcode: params.barcode})

    return NextResponse.json(searchedProducts, { status: 200 })
  } catch (err) {
    console.log("[search_GET]", err)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const dynamic = "force-dynamic";
