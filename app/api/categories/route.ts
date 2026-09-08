import { connectToDB } from "@/lib/mongoDB";
import { NextRequest, NextResponse } from "next/server";

import Category from "@/lib/models/Category";
import Product from "@/lib/models/Product";

export const POST = async (req: NextRequest) => {
  try {
    await connectToDB()

    const { name, image } = await req.json()

    const existingCategory = await Category.findOne({ name })

    if (existingCategory) {
      return new NextResponse("Category already exists", { status: 400 })
    }

    if (!name) {
      return new NextResponse("Name is required", { status: 400 })
    }

    const newCategory = await Category.create({
      name,
      image,
    })

    await newCategory.save()

    return NextResponse.json(newCategory, { status: 200 })
  } catch (err) {
    console.log("[categories_POST]", err)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const GET = async (req: NextRequest) => {
  try {
    await connectToDB()

    const categories = await Category.find().sort({ createdAt: "desc" })

    const categoriesWithCounts = await Promise.all(categories.map(async (category) => {
      const productCount = await Product.countDocuments({ category: category.name });
      return {
        ...category.toObject(),
        productCount: productCount
      };
    }));

    return NextResponse.json(categoriesWithCounts, { status: 200 })
  } catch (err) {
    console.log("[categories_GET]", err)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const dynamic = "force-dynamic";