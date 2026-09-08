import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";

export const POST = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Category } = ctx.models;
    const { name, image } = await req.json();

    const existingCategory = await Category.findOne({ name });

    if (existingCategory) {
      return new NextResponse("Category already exists", { status: 400 });
    }

    if (!name) {
      return new NextResponse("Name is required", { status: 400 });
    }

    const newCategory = await Category.create({
      name,
      image,
    });

    await newCategory.save();

    return NextResponse.json(newCategory, { status: 200 });
  } catch (err) {
    console.log("[categories_POST]", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
};

export const GET = async (req: NextRequest) => {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Category, Product } = ctx.models;
    const categories = await Category.find().sort({ createdAt: "desc" });

    const categoriesWithCounts = await Promise.all(
      categories.map(async (category) => {
        const productCount = await Product.countDocuments({ category: category.name });
        return {
          ...category.toObject(),
          productCount: productCount,
        };
      })
    );

    return withCors(req, NextResponse.json(categoriesWithCounts, { status: 200 }));
  } catch (err) {
    console.log("[categories_GET]", err);
    return withCors(req, new NextResponse("Internal Server Error", { status: 500 }));
  }
};

export const OPTIONS = async (req: NextRequest) =>
  withCors(req, new NextResponse(null, { status: 204 }));

export const dynamic = "force-dynamic";