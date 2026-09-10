import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";

export const OPTIONS = async (req: NextRequest) =>
  withCors(req, new NextResponse(null, { status: 204 }));

export const PATCH = async (
  req: NextRequest,
  props: { params: Promise<{ productId: string }> }
) => {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Product } = ctx.models;

    const product = await Product.findById(params.productId);
    if (!product) {
      return withCors(
        req,
        NextResponse.json({ message: "Product not found" }, { status: 404 })
      );
    }

    const body = await req.json();
    const current = typeof product.stock === "number" ? product.stock : 0;
    let next = current;

    if (typeof body.stock === "number" && Number.isFinite(body.stock)) {
      next = body.stock;
    } else if (typeof body.delta === "number" && Number.isFinite(body.delta)) {
      next = current + body.delta;
    } else {
      return withCors(
        req,
        NextResponse.json({ message: "Provide stock or delta" }, { status: 400 })
      );
    }

    next = Math.max(0, Math.round(next));
    product.stock = next;
    await product.save();

    return withCors(req, NextResponse.json({ stock: next }, { status: 200 }));
  } catch (err) {
    console.log("[productId_stock_PATCH]", err);
    return withCors(req, new NextResponse("Internal error", { status: 500 }));
  }
};

export const dynamic = "force-dynamic";
