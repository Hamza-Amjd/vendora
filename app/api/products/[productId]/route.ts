import { normalizeProductForResponse } from "@/lib/normalizeProduct";

import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { normalizeProductKind, productKindRequiresPrice } from "@/lib/product-kind";
export const GET = async (req: NextRequest, props: { params: Promise<{ productId: string }> }) => {
  const params = await props.params;
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Collection, Product } = ctx.models;

    const product = await Product.findById(params.productId).populate({
      path: "collections",
      model: Collection,
    });

    if (!product) {
      return withCors(req, new NextResponse(
        JSON.stringify({ message: "Product not found" }),
        { status: 404 }
      ));
    }
    return withCors(req, new NextResponse(JSON.stringify(normalizeProductForResponse(product)), {
      status: 200
    }));
  } catch (err) {
    console.log("[productId_GET]", err);
    return withCors(req, new NextResponse("Internal error", { status: 500 }));
  }
};

export const OPTIONS = async (req: NextRequest) =>
  withCors(req, new NextResponse(null, { status: 204 }));

export const POST = async (req: NextRequest, props: { params: Promise<{ productId: string }> }) => {
  const params = await props.params;
  try {

    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Collection, Product } = ctx.models;

    const product = await Product.findById(params.productId);

    if (!product) {
      return new NextResponse(
        JSON.stringify({ message: "Product not found" }),
        { status: 404 }
      );
    }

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
      return new NextResponse("Not enough data to create a new product", {
        status: 400,
      });
    }

    if (productKindRequiresPrice(productType) && (price === undefined || price === null || Number(price) < 0.1)) {
      return NextResponse.json(
        { message: "Price is required for standard products." },
        { status: 400 }
      );
    }

    const addedCollections = collections.filter(
      (collectionId: string) => !product.collections.includes(collectionId)
    );
    // included in new data, but not included in the previous data

    const removedCollections = product.collections.filter(
      (collectionId: string) => !collections.includes(collectionId)
    );
    // included in previous data, but not included in the new data

    // Update collections
    await Promise.all([
      // Update added collections with this product
      ...addedCollections.map((collectionId: string) =>
        Collection.findByIdAndUpdate(collectionId, {
          $push: { products: product._id },
        })
      ),

      // Update removed collections without this product
      ...removedCollections.map((collectionId: string) =>
        Collection.findByIdAndUpdate(collectionId, {
          $pull: { products: product._id },
        })
      ),
    ]);

    // Update product
    const updatedProduct = await Product.findByIdAndUpdate(
      product._id,
      {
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
        sizes,
        colors,
        material: material || [],
        price,
        wholesalePrice: wholesalePrice ?? 0,
        discount,
        brand: brand || "",
        specifications: specifications || [],
        warranty,
        stock,
        isBundle,
        bundleProducts,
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
      },
      { new: true }
    ).populate({ path: "collections", model: Collection });

    await updatedProduct.save();

    return NextResponse.json(updatedProduct, { status: 200 });
  } catch (err) {
    console.log("[productId_POST]", err);
    return new NextResponse("Internal error", { status: 500 });
  }
};

export const DELETE = async (req: NextRequest, props: { params: Promise<{ productId: string }> }) => {
  const params = await props.params;
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Collection, Product } = ctx.models;

    const product = await Product.findById(params.productId);

    if (!product) {
      return new NextResponse(
        JSON.stringify({ message: "Product not found" }),
        { status: 404 }
      );
    }

    await Product.findByIdAndDelete(product._id);

    // Update collections
    await Promise.all(
      product.collections.map((collectionId: string) =>
        Collection.findByIdAndUpdate(collectionId, {
          $pull: { products: product._id },
        })
      )
    );

    return new NextResponse(JSON.stringify({ message: "Product deleted" }), {
      status: 200,
    });
  } catch (err) {
    console.log("[productId_DELETE]", err);
    return new NextResponse("Internal error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";

