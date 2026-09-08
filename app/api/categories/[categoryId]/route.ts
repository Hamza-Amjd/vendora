import { connectToDB } from "@/lib/mongoDB";
import { NextRequest, NextResponse } from "next/server";

import Category from "@/lib/models/Category";

export const GET = async (req: NextRequest, props: { params: Promise<{ categoryId: string }> }) => {
  const params = await props.params;
  try {
    await connectToDB()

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
    await connectToDB()

    const { name, image } = await req.json()

    const category = await Category.findById(params.categoryId)

    if (!category) {
      return new NextResponse(JSON.stringify({ message: "Category not found" }), { status: 404 })
    }

    category.name = name || category.name
    category.image = image || category.image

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
    await connectToDB()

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