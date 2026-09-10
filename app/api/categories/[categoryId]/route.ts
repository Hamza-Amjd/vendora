import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { normalizeProductKind, normalizeCategorySubs } from "@/lib/product-kind";
export const GET = async (req: NextRequest, props: { params: Promise<{ categoryId: string }> }) => {
  const params = await props.params;
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Category } = ctx.models;
    const category = await Category.findById(params.categoryId)

    if (!category) {
      return new NextResponse(JSON.stringify({ message: "Category not found" }), { status: 404 })
    }

    return NextResponse.json(category, { status: 200 })
  } catch (err) {
    console.log("[categoryId_GET]", err)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const POST = async (req: NextRequest, props: { params: Promise<{ categoryId: string }> }) => {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Category } = ctx.models;
    const { name, image, type, subs } = await req.json()

    const category = await Category.findById(params.categoryId)

    if (!category) {
      return new NextResponse(JSON.stringify({ message: "Category not found" }), { status: 404 })
    }

    category.name = name || category.name
    category.image = image || category.image
    if (type !== undefined && type !== null && type !== "") {
      category.type = normalizeProductKind(type)
    }
    if (subs !== undefined) {
      category.subs = normalizeCategorySubs(subs)
    }

    await category.save()

    return NextResponse.json(category, { status: 200 })
  } catch (err) {
    console.log("[categoryId_POST]", err)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const DELETE = async (req: NextRequest, props: { params: Promise<{ categoryId: string }> }) => {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Category } = ctx.models;
    const category = await Category.findById(params.categoryId)

    if (!category) {
      return new NextResponse(JSON.stringify({ message: "Category not found" }), { status: 404 })
    }

    await Category.findByIdAndDelete(params.categoryId)

    return new NextResponse(JSON.stringify({ message: "Category deleted" }), { status: 200 })
  } catch (err) {
    console.log("[categoryId_DELETE]", err)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const dynamic = "force-dynamic";