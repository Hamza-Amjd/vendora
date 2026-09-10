import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { normalizeProductsForResponse } from "@/lib/normalizeProduct";
import {
  normalizeProductKind,
  productKindMongoFilter,
  productKindRequiresPrice,
} from "@/lib/product-kind";

export const POST = async (req: NextRequest) => {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Product, Collection } = ctx.models;

    const {
      title,
      description,
      productOverview,
      features,
      sizeGuide,
      media,
      type,
      category,
      subcategory,
      collections,
      tags,
      sizes,
      colors,
      material,
      price,
      wholesalePrice,
      discount,
      brand,
      specifications,
      warranty,
      stock,
      isBundle,
      bundleProducts,
      isPreorder,
      expectedShipDate,
      deliveryNotice,
      flavour,
      biologicalSource,
      edition,
      isMixAndMatch,
      mixAndMatchSlots,
      mixAndMatchProducts,
      rating,
      reviewCount,
      isBestSeller,
      stripePriceId,
    } = await req.json();

    const productType = normalizeProductKind(type);

    if (!title || !description || !media) {
      return new NextResponse("Not enough data to create a product", {
        status: 400,
      });
    }

    if (productKindRequiresPrice(productType) && (price === undefined || price === null || Number(price) < 0.1)) {
      return NextResponse.json(
        { message: "Price is required for standard products." },
        { status: 400 }
      );
    }

    const newProduct = await Product.create({
      title,
      description,
      productOverview,
      features,
      sizeGuide,
      media,
      type: productType,
      category,
      subcategory: subcategory || "",
      collections,
      tags,
      sizes, // now array of objects
      colors,
      material: material || [],
      price,
      wholesalePrice: wholesalePrice ?? 0,
      discount: discount || 0,
      brand: brand || "",
      specifications: specifications || [],
      warranty: warranty || "",
      stock: stock || 0,
      isBundle: isBundle || false,
      bundleProducts: bundleProducts || [],
      isMixAndMatch: isMixAndMatch || false,
      mixAndMatchSlots: mixAndMatchSlots || 3,
      mixAndMatchProducts: mixAndMatchProducts || [],
      isPreorder: isPreorder || false,
      expectedShipDate: expectedShipDate || "",
      deliveryNotice: deliveryNotice || "",
      flavour: flavour || "",
      biologicalSource: biologicalSource || "",
      edition: edition || "",
      rating: rating ?? 4.9,
      reviewCount: reviewCount ?? 0,
      isBestSeller: isBestSeller || false,
      stripePriceId: stripePriceId || "",
    });

    await newProduct.save();

    if (collections) {
      for (const collectionId of collections) {
        const collection = await Collection.findById(collectionId);
        if (collection) {
          collection.products.push(newProduct._id);
          await collection.save();
        }
      }
    }

    return NextResponse.json(newProduct, { status: 200 });
  } catch (err) {
    console.log("[products_POST]", err);
    return new NextResponse("Internal Error", { status: 500 });
  }
};

export const GET = async (req: NextRequest) => {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Product, Collection } = ctx.models;

    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")
    const type = searchParams.get("type")

    const query: Record<string, unknown> = {}
    if (category) query.category = category
    const kindFilter = productKindMongoFilter(type)
    if (kindFilter) Object.assign(query, kindFilter)

    const products = await Product.find(query).populate({ path: "collections", model: Collection });

    const response = NextResponse.json(normalizeProductsForResponse(products), { status: 200 });
    // Storefront reads are cacheable at the edge; the tenant slug is already
    // part of the URL, so each store gets its own cache key.
    if (!ctx.authenticated) {
      response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    }
    return withCors(req, response);
  } catch (err) {
    console.log("[products_GET]", err);
    return new NextResponse("Internal Error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";


export const OPTIONS = async (req: NextRequest) =>
  withCors(req, new NextResponse(null, { status: 204 }));
