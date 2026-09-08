import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
const productsToSeed = [
    {
        id: 1,
        title: "Truly Didas | 42ml | Clarified Butter, Caramelized Flavour, Keto and Paleo Friendly, Gluten Free, Lactose and Casein Free, Carnivore",
        edition: "Travel Size",
        price: 6.99,
        media: ["/product/small.webp"],
        description: "Experience the richness of Pure 42ml Truly Didas, crafted in small batches from premium artisanal Canadian butter. More than just a kitchen essential, this ghee embodies quality, purity, and dedication. Ideal for cooking, baking, and even preparing baby food, it adds depth, nourishment, and authentic flavor to every recipe. Convenient delivery across Canada ensures you enjoy this wholesome, nutrient-packed ghee right at your doorstep.",
        sizes: [{ name: "42ml", priceChange: 0 }],
        brand: "Truly Didas",
        flavour: "Clarified Butter",
        biologicalSource: "Cow",
        stock: 100
    },
    {
        id: 2,
        title: "Truly Didas | 350ml | Clarified Butter, Caramelized Flavour, Keto and Paleo Friendly, Gluten Free, Lactose and Casein Free, Carnivore",
        edition: "Kitchen Staple",
        price: 16.99,
        media: ["/product/medium.png"],
        description: "Experience the richness of Pure 350ml Truly Didas, crafted in small batches from premium artisanal Canadian butter. More than just a kitchen essential, this ghee embodies quality, purity, and dedication. Ideal for cooking, baking, and even preparing baby food, it adds depth, nourishment, and authentic flavor to every recipe. Convenient delivery across Canada ensures you enjoy this wholesome, nutrient-packed ghee right at your doorstep.",
        sizes: [{ name: "350ml", priceChange: 0 }],
        brand: "Truly Didas",
        flavour: "Clarified Butter",
        biologicalSource: "Cow",
        stock: 100
    },
    {
        id: 3,
        title: "Truly Didas | 560ml | Clarified Butter, Caramelized Flavour, Keto and Paleo Friendly, Gluten Free, Lactose and Casein Free, Carnivore",
        edition: "Family Saver",
        price: 24.99,
        media: ["/product/large.webp"],
        description: "Experience the richness of Pure 560ml Truly Didas, crafted in small batches from premium artisanal Canadian butter. More than just a kitchen essential, this ghee embodies quality, purity, and dedication. Ideal for cooking, baking, and even preparing baby food, it adds depth, nourishment, and authentic flavor to every recipe. Convenient delivery across Canada ensures you enjoy this wholesome, nutrient-packed ghee right at your doorstep.",
        sizes: [{ name: "560ml", priceChange: 0 }],
        brand: "Truly Didas",
        flavour: "Clarified Butter",
        biologicalSource: "Cow",
        stock: 100
    },
    {
        id: 4,
        title: "Bundle Offer",
        edition: "Bundle",
        isBundle: true,
        price: 30.00,
        media: ["/product/bundle2.webp"],
        description: "Exclusive bundle offer.",
        bundleProducts: [
            {
                id: 11,
                name: "Bundle Offer for 2",
                edition: "Travel Size",
                price: 30.00,
                image: "/product/bundle2.webp",
                description: "Experience the richness of Pure Truly Didas... (Bundle 2)",
                brand: "Truly Didas",
                flavour: "Clarified Butter",
                biologicalSource: "Cow"
            },
            {
                id: 22,
                name: "Bundle Offer for 3",
                edition: "Kitchen Staple",
                price: 45.00,
                image: "/product/bundle3.webp",
                description: "Experience the richness of Pure Truly Didas... (Bundle 3)",
                brand: "Truly Didas",
                flavour: "Clarified Butter",
                biologicalSource: "Cow"
            },
        ],
        stock: 50
    }
];

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const key = searchParams.get("key");

        if (key !== "admin123") {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { Product } = ctx.models;

        // WARNING: This deletes all existing products to ensure a clean seed.
        // Comment this out if you want to append instead.
        await Product.deleteMany({});

        for (const p of productsToSeed) {
            await Product.create(p);
        }

        return NextResponse.json({ message: "Database seeded successfully", count: productsToSeed.length }, { status: 200 });
    } catch (err) {
        console.log("[seed_GET]", err);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
