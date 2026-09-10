"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { ProductType, CollectionType } from "@/lib/types";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "../ui/textarea";
import ImageUpload from "../custom ui/ImageUpload";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import MultiSelect from "../custom ui/MultiSelect";
import Loader from "../custom ui/Loader";
import MultiText from "../custom ui/MultiText";
import FormSection from "@/components/layout/FormSection";
import StickyFormActions from "@/components/layout/StickyFormActions";
import { Switch } from "@/components/ui/switch";
import { useStoreConfig } from "@/components/providers/StoreConfigProvider";
import { isProductFieldEnabled, type ProductFieldKey } from "@/lib/product-fields";
import {
  PRODUCT_KINDS,
  PRODUCT_KIND_LABELS,
  productKindShowsDiscount,
  type ProductKind,
} from "@/lib/product-kind";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const sizeSchema = z.object({
  name: z.string().min(1),
  priceChange: z.number().min(0),
  description: z.string().optional(),
});

const specificationSchema = z.object({
  name: z.string().min(1),
  value: z.string().min(1),
});

const bundleProductSchema = z.object({
  id: z.number(),
  name: z.string().min(1),
  edition: z.string().min(1),
  price: z.number().min(0.1),
  image: z.string().min(1),
  description: z.string().optional(),
  brand: z.string().optional(),
  flavour: z.string().optional(),
  biologicalSource: z.string().optional(),
});

const mixAndMatchProductSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  image: z.string().min(1),
  description: z.string().optional(),
  flavour: z.string().optional(),
  edition: z.string().optional(),
});

const formSchema = z
  .object({
  title: z.string().min(2),
  description: z.string().trim(),
  productOverview: z.string().trim(),
  features: z.array(z.string()),
  media: z.array(z.string()),
  type: z.enum(["standard", "custom", "blindbox"]),
  category: z.string().optional(),
  subcategory: z.string().optional(),
  collections: z.array(z.string()),
  tags: z.array(z.string()),
  sizes: z.array(sizeSchema),
  colors: z.array(z.string()),
  material: z.array(z.string()),
  sizeGuide: z.string().optional(),
  price: z.number().min(0).optional(),
  wholesalePrice: z.number().min(0).default(0),
  discount: z.number().min(0).max(100),
  brand: z.string().optional(),
  flavour: z.string().optional(),
  biologicalSource: z.string().optional(),
  edition: z.string().optional(),
  specifications: z.array(specificationSchema).optional(),
  warranty: z.string().optional(),
  stock: z.number().min(0).default(0),
  isBundle: z.boolean().default(false),
  bundleProducts: z.array(bundleProductSchema).optional(),
  isMixAndMatch: z.boolean().default(false),
  mixAndMatchSlots: z.number().min(1).max(20).default(3),
  mixAndMatchProducts: z.array(mixAndMatchProductSchema).optional(),
  isPreorder: z.boolean().default(false),
  expectedShipDate: z.string().optional(),
  deliveryNotice: z.string().optional(),
  rating: z.number().min(0).max(5).default(4.9),
  reviewCount: z.number().min(0).default(0),
  isBestSeller: z.boolean().default(false),
  stripePriceId: z.string().optional(),
})
  .superRefine((val, ctx) => {
    if (val.type === "standard" && (val.price === undefined || val.price === null || Number(val.price) < 0.1)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["price"],
        message: "Price is required for standard products.",
      });
    }
  });

type FormData = z.infer<typeof formSchema>;
type SizeFormData = z.infer<typeof sizeSchema>;
type SpecificationFormData = z.infer<typeof specificationSchema>;
type BundleProductFormData = z.infer<typeof bundleProductSchema>;
type MixAndMatchProductFormData = z.infer<typeof mixAndMatchProductSchema>;
type ApiCategory = { _id: string; name: string; type?: ProductKind; subs?: string[] };

interface ProductFormProps {
  initialData?: ProductType | null; //Must have "?" to make it optional
}

const ProductForm: React.FC<ProductFormProps> = ({ initialData }) => {
  const { productFields } = useStoreConfig();
  // Per-store field visibility; an empty list shows every legacy field.
  // Opt-in fields (product type, subcategory, colors, materials, size guide)
  // stay hidden until enabled in Settings.
  const shows = (key: ProductFieldKey) => isProductFieldEnabled(productFields, key);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [collections, setCollections] = useState<CollectionType[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: initialData
      ? {
        ...initialData,
        media: initialData.media || [],
        features: initialData.features || [],
        productOverview: initialData.productOverview || "",
        type: (initialData.type as ProductKind) || "standard",
        subcategory: initialData.subcategory || "",
        collections: Array.isArray(initialData.collections)
          ? initialData.collections.map((collection: CollectionType) => collection._id)
          : [],
        colors: initialData.colors || [],
        material: initialData.material || [],
        sizeGuide: initialData.sizeGuide || "",
        tags: initialData.tags || [],
        brand: initialData.brand || "",
        sizes: initialData.sizes?.length
          ? initialData.sizes
          : (initialData as { weight?: string }).weight
            ? [{ name: (initialData as { weight?: string }).weight!, priceChange: 0, description: "" }]
            : [],
        flavour: initialData.flavour || "",
        biologicalSource: initialData.biologicalSource || "",
        edition: initialData.edition || "",
        specifications: initialData.specifications || [],
        warranty: initialData.warranty || "",
        stock: initialData.stock || 0,
        isBundle: initialData.isBundle || false,
        bundleProducts: initialData.bundleProducts || [],
        wholesalePrice: (initialData as any).wholesalePrice ?? 0,
        isMixAndMatch: initialData.isMixAndMatch || false,
        mixAndMatchSlots: (initialData as any).mixAndMatchSlots || 3,
        mixAndMatchProducts: (initialData as any).mixAndMatchProducts || [],
        isPreorder: initialData.isPreorder || false,
        expectedShipDate: initialData.expectedShipDate || "",
        deliveryNotice: initialData.deliveryNotice || "",
        rating: (initialData as any).rating ?? 4.9,
        reviewCount: (initialData as any).reviewCount ?? 0,
        isBestSeller: (initialData as any).isBestSeller || false,
        stripePriceId: (initialData as any).stripePriceId || "",
      }
      : ({
        title: "",
        description: "",
        productOverview: "",
        features: [],
        media: [],
        type: "standard",
        category: "",
        subcategory: "",
        collections: [],
        tags: [],
        sizes: [],
        colors: [],
        material: [],
        sizeGuide: "",
        price: 0.1,
        wholesalePrice: 0,
        discount: 0,
        brand: "",
        flavour: "",
        biologicalSource: "",
        edition: "",
        specifications: [],
        warranty: "",
        stock: 0,
        isBundle: false,
        bundleProducts: [],
        isMixAndMatch: false,
        mixAndMatchSlots: 3,
        mixAndMatchProducts: [],
        isPreorder: false,
        expectedShipDate: "",
        deliveryNotice: "",
        rating: 4.9,
        reviewCount: 0,
        isBestSeller: false,
        stripePriceId: "",
      } as FormData),
  });

  const [sizeInputs, setSizeInputs] = useState<SizeFormData[]>(
    form.getValues("sizes") || []
  );

  const [specificationInputs, setSpecificationInputs] = useState<SpecificationFormData[]>(
    form.getValues("specifications") || []
  );
  const [bundleInputs, setBundleInputs] = useState<BundleProductFormData[]>(
    form.getValues("bundleProducts") || []
  );

  const [mixAndMatchInputs, setMixAndMatchInputs] = useState<MixAndMatchProductFormData[]>(
    (form.getValues("mixAndMatchProducts") as MixAndMatchProductFormData[]) || []
  );

  const typedCatalog = shows("productType");
  const selectedType = (form.watch("type") || "standard") as ProductKind;
  const selectedCategory = form.watch("category");
  const showPrice = selectedType === "standard";
  const showDiscount = productKindShowsDiscount(selectedType);
  const subcategoryOptions =
    categories.find((c) => c.name === selectedCategory)?.subs || [];

  const getCollections = async () => {
    try {
      const res = await fetch("/api/collections", {
        method: "GET",
      });
      const data = await res.json();
      setCollections(data);
      setLoading(false);
    } catch (err) {
      console.log("[collections_GET]", err);
      toast.error("Something went wrong! Please try again.");
    }
  };

  const getCategories = async (kind?: ProductKind) => {
    try {
      const qs = kind ? `?type=${encodeURIComponent(kind)}` : "";
      const res = await fetch(`/api/categories${qs}`, {
        method: "GET",
      });
      const data = await res.json();
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      console.log("[categories_GET]", err);
      toast.error("Something went wrong! Please try again.");
    }
  };

  useEffect(() => {
    getCollections();
  }, []);

  useEffect(() => {
    getCategories(typedCatalog ? selectedType : undefined);
  }, [typedCatalog, selectedType]);

  useEffect(() => {
    const current = form.getValues("category");
    if (current && categories.length && !categories.some((c) => c.name === current)) {
      form.setValue("category", "");
      form.setValue("subcategory", "");
    }
  }, [categories, form]);

  useEffect(() => {
    const cat = categories.find((c) => c.name === selectedCategory);
    if (!cat) return;
    const current = form.getValues("subcategory") || "";
    if (current && !(cat.subs || []).includes(current)) {
      form.setValue("subcategory", "");
    }
  }, [selectedCategory, categories, form]);

  const handleKeyPress = (
    e:
      | React.KeyboardEvent<HTMLInputElement>
      | React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
    }
  };

  const onSubmit = async (values: FormData) => {
    try {
      setLoading(true);
      const url = initialData
        ? `/api/products/${initialData._id}`
        : "/api/products";
      const res = await fetch(url, {
        method: "POST",
        body: JSON.stringify(values),
      });
      if (res.ok) {
        toast.success(`Product ${initialData ? "updated" : "created"}`);
        router.push("/products");
      } else {
        const errorData = await res.json();
        toast.error(
          errorData.message || "Something went wrong! Please try again."
        );
      }
    } catch (err) {
      console.log("[products_POST]", err);
      toast.error("Something went wrong! Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAddSize = () => {
    setSizeInputs([
      ...sizeInputs,
      { name: "", priceChange: 0, description: "" },
    ]);
  };

  const handleSizeChange = (
    idx: number,
    field: keyof SizeFormData,
    value: any
  ) => {
    const updated: any = [...sizeInputs];
    updated[idx][field] = value;
    setSizeInputs(updated);
    form.setValue("sizes", updated);
  };

  const handleRemoveSize = (idx: number) => {
    const updated = sizeInputs.filter((_, i) => i !== idx);
    setSizeInputs(updated);
    form.setValue("sizes", updated);
  };



  const handleAddSpecification = () => {
    setSpecificationInputs([
      ...specificationInputs,
      { name: "", value: "" },
    ]);
  };

  const handleSpecificationChange = (
    idx: number,
    field: keyof SpecificationFormData,
    value: string
  ) => {
    const updated = [...specificationInputs];
    updated[idx][field] = value;
    setSpecificationInputs(updated);
    form.setValue("specifications", updated);
  };

  const handleRemoveSpecification = (idx: number) => {
    const updated = specificationInputs.filter((_, i) => i !== idx);
    setSpecificationInputs(updated);
    form.setValue("specifications", updated);
  };

  const handleAddBundleProduct = () => {
    setBundleInputs([
      ...bundleInputs,
      {
        id: Date.now(),
        name: "",
        edition: "",
        price: 0.1,
        image: "",
        description: "",
        brand: "",
        flavour: "",
        biologicalSource: "",
      },
    ]);
  };

  const handleBundleProductChange = (
    idx: number,
    field: keyof BundleProductFormData,
    value: any
  ) => {
    const updated: any = [...bundleInputs];
    updated[idx][field] = value;
    setBundleInputs(updated);
    form.setValue("bundleProducts", updated);
  };

  const handleRemoveBundleProduct = (idx: number) => {
    const updated = bundleInputs.filter((_, i) => i !== idx);
    setBundleInputs(updated);
    form.setValue("bundleProducts", updated);
  };

  // --- Mix & Match product handlers ---
  const handleAddMixAndMatchProduct = () => {
    const updated = [
      ...mixAndMatchInputs,
      { id: String(Date.now()), name: "", image: "", description: "", flavour: "", edition: "" },
    ];
    setMixAndMatchInputs(updated);
    form.setValue("mixAndMatchProducts", updated);
  };

  const handleMixAndMatchProductChange = (
    idx: number,
    field: keyof MixAndMatchProductFormData,
    value: string
  ) => {
    const updated = [...mixAndMatchInputs];
    updated[idx] = { ...updated[idx], [field]: value };
    setMixAndMatchInputs(updated);
    form.setValue("mixAndMatchProducts", updated);
  };

  const handleRemoveMixAndMatchProduct = (idx: number) => {
    const updated = mixAndMatchInputs.filter((_, i) => i !== idx);
    setMixAndMatchInputs(updated);
    form.setValue("mixAndMatchProducts", updated);
  };

  return loading ? (
    <Loader />
  ) : (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 pb-4">
        <FormSection title="Basics" description="Title, description, and media.">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Title"
                    {...field}
                    onKeyDown={handleKeyPress}
                  />
                </FormControl>
                <FormMessage className="text-red-1" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Description"
                    {...field}
                    rows={8}
                    className="resize-y"
                    style={{ whiteSpace: 'pre-wrap' }}
                  />
                </FormControl>
                <FormMessage className="text-red-1" />
              </FormItem>
            )}
          />
          {shows("productOverview") && (
            <FormField
              control={form.control}
              name="productOverview"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Product Overview</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Product Overview"
                      {...field}
                      rows={6}
                      className="resize-y"
                      style={{ whiteSpace: 'pre-wrap' }}
                    />
                  </FormControl>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
          )}
          {shows("features") && (
            <FormField
              control={form.control}
              name="features"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Features</FormLabel>
                  <FormControl>
                    <MultiText
                      placeholder="Features"
                      value={field.value}
                      onChange={(feature) =>
                        field.onChange([...field.value, feature])
                      }
                      onRemove={(featureToRemove) =>
                        field.onChange([
                          ...field.value.filter(
                            (feature) => feature !== featureToRemove
                          ),
                        ])
                      }
                    />
                  </FormControl>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
          )}
          <div className="md:grid md:grid-cols-2 gap-8 mb-8">
            {shows("flavour") && (
              <FormField
                control={form.control}
                name="flavour"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type / Flavour</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Wildflower Honey, A2 Ghee" {...field} onKeyDown={handleKeyPress} />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {shows("biologicalSource") && (
              <FormField
                control={form.control}
                name="biologicalSource"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Biological Source</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Bees, Cow, Buffalo" {...field} onKeyDown={handleKeyPress} />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {shows("edition") && (
              <FormField
                control={form.control}
                name="edition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Edition</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Limited Edition, Spring Harvest" {...field} onKeyDown={handleKeyPress} />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
          </div>
          <FormField
            control={form.control}
            name="media"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Image</FormLabel>
                <FormControl>
                  <ImageUpload
                    value={field.value ?? []}
                    onChange={(url) => {
                      const current = field.value ?? [];
                      if (current.includes(url)) return;
                      field.onChange([...current, url]);
                    }}
                    onRemove={(url) =>
                      field.onChange([
                        ...(field.value ?? []).filter((image) => image !== url),
                      ])
                    }
                  />
                </FormControl>
                <FormMessage className="text-red-1" />
              </FormItem>
            )}
          />
          <div className="md:grid md:grid-cols-2 gap-8 mb-8">
            {shows("brand") && (
              <FormField
                control={form.control}
                name="brand"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Brand</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Brand Name"
                        {...field}
                        onKeyDown={handleKeyPress}
                      />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {shows("warranty") && (
              <FormField
                control={form.control}
                name="warranty"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Warranty</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. 1 Year"
                        {...field}
                        onKeyDown={handleKeyPress}
                      />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
          </div>
        </FormSection>
        <FormSection title="Pricing & inventory" description="Price, category, stock, and merchandising tags.">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4 md:gap-8">
            {typedCatalog && (
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product Type</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => field.onChange(value as ProductKind)}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PRODUCT_KINDS.map((kind) => (
                          <SelectItem key={kind} value={kind}>
                            {PRODUCT_KIND_LABELS[kind]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {showPrice && (
            <FormField
              control={form.control}
              name="price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Price ($)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder="Price"
                      step="0.01"
                      value={field.value}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                      onKeyDown={handleKeyPress}
                    />
                  </FormControl>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
            )}
            {shows("wholesalePrice") && (
              <FormField
                control={form.control}
                name="wholesalePrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Wholesale Price ($)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="Wholesale price (0 = not for wholesale)"
                        step="0.01"
                        min="0"
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value) || 0)}
                        onKeyDown={handleKeyPress}
                      />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {showDiscount && (
            <FormField
              control={form.control}
              name="discount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Discount (%)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder="Discount percentage"
                      min="0"
                      max="100"
                      value={field.value}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                      onKeyDown={handleKeyPress}
                    />
                  </FormControl>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
            )}
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select value={field.value || undefined} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category._id} value={category.name}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
            {typedCatalog && subcategoryOptions.length > 0 && (
              <FormField
                control={form.control}
                name="subcategory"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Subcategory</FormLabel>
                    <Select
                      value={field.value ? field.value : "__none__"}
                      onValueChange={(value) => field.onChange(value === "__none__" ? "" : value)}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={subcategoryOptions.length ? "Select a subcategory" : "None"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">
                          {subcategoryOptions.length ? "None" : "— None —"}
                        </SelectItem>
                        {subcategoryOptions.map((sub) => (
                          <SelectItem key={sub} value={sub}>
                            {sub}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            <FormField
              control={form.control}
              name="stock"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Stock Level</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder="Available Stock"
                      min="0"
                      value={field.value}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                      onKeyDown={handleKeyPress}
                    />
                  </FormControl>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
            {shows("tags") && (
              <FormField
                control={form.control}
                name="tags"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tags</FormLabel>
                    <FormControl>
                      <MultiText
                        placeholder="Tags"
                        value={field.value}
                        onChange={(tag) => field.onChange([...field.value, tag])}
                        onRemove={(tagToRemove) =>
                          field.onChange([
                            ...field.value.filter((tag) => tag !== tagToRemove),
                          ])
                        }
                      />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {shows("colors") && (
              <FormField
                control={form.control}
                name="colors"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Colors</FormLabel>
                    <FormControl>
                      <MultiText
                        placeholder="Colors"
                        value={field.value || []}
                        onChange={(color) => field.onChange([...(field.value || []), color])}
                        onRemove={(colorToRemove) =>
                          field.onChange((field.value || []).filter((color) => color !== colorToRemove))
                        }
                      />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {shows("material") && (
              <FormField
                control={form.control}
                name="material"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Material</FormLabel>
                    <FormControl>
                      <MultiText
                        placeholder="Materials"
                        value={field.value || []}
                        onChange={(m) => field.onChange([...(field.value || []), m])}
                        onRemove={(mToRemove) =>
                          field.onChange((field.value || []).filter((m) => m !== mToRemove))
                        }
                      />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
          </div>
        </FormSection>
        <FormSection title="Reviews & merchandising">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
            {shows("isBestSeller") && (
              <FormField
                control={form.control}
                name="isBestSeller"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between space-y-0 rounded-md border p-4">
                    <div className="space-y-1 pr-4">
                      <FormLabel>Best Seller</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Shows a Best Seller badge on the storefront.
                      </p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            )}
            {shows("rating") && (
              <FormField
                control={form.control}
                name="rating"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Star rating (0–5)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        max={5}
                        step={0.1}
                        {...field}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                        onKeyDown={handleKeyPress}
                      />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {shows("rating") && (
              <FormField
                control={form.control}
                name="reviewCount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Review count</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        {...field}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                        onKeyDown={handleKeyPress}
                      />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {shows("stripePriceId") && (
              <FormField
                control={form.control}
                name="stripePriceId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pantry Club Stripe Price ID</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="price_..."
                        {...field}
                        onKeyDown={handleKeyPress}
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">
                      Optional. Recurring Stripe Price for monthly Pantry Club subscription.
                    </p>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
          </div>
        </FormSection>
        <FormSection title="Pre-order & delivery">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
            {shows("isPreorder") && (
              <FormField
                control={form.control}
                name="isPreorder"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between space-y-0 rounded-md border p-4">
                    <div className="space-y-1 pr-4">
                      <FormLabel>This is a Pre-order product</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Enable this to allow customers to pre-order before stock is available.
                      </p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            )}
            {form.watch("isPreorder") && (
              <FormField
                control={form.control}
                name="expectedShipDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expected Ship Date</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. March 25, 2026"
                        {...field}
                        onKeyDown={handleKeyPress}
                      />
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
            {shows("deliveryNotice") && (
              <FormField
                control={form.control}
                name="deliveryNotice"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Delivery Notice / Special Shipping Info</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Shipped in insulated packaging. Delivers within 2-3 days."
                        {...field}
                        onKeyDown={handleKeyPress}
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground italic">
                      This message will be displayed on the product details page.
                    </p>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            )}
          </div>
          {collections.length > 0 && (
            <FormField
              control={form.control}
              name="collections"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Collections</FormLabel>
                  <FormControl>
                    <MultiSelect
                      placeholder="Collections"
                      collections={collections}
                      value={field.value}
                      onChange={(_id) =>
                        field.onChange([...field.value, _id])
                      }
                      onRemove={(idToRemove) =>
                        field.onChange([
                          ...field.value.filter(
                            (collectionId) => collectionId !== idToRemove
                          ),
                        ])
                      }
                    />
                  </FormControl>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
          )}
        </FormSection>
        <FormSection title="Sizes, specs & bundles">
          {shows("sizeGuide") && (
            <FormField
              control={form.control}
              name="sizeGuide"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Size Guide</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Size guide information"
                      {...field}
                      rows={4}
                      className="resize-y"
                      onKeyDown={handleKeyPress}
                    />
                  </FormControl>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
          )}
          <FormField
            control={form.control}
            name="sizes"
            render={() => (
              <FormItem className="col-span-3">
                {" "}
                {/* Make it span full width */}
                <FormLabel>Sizes / Volumes</FormLabel>
                <p className="text-xs text-muted-foreground mb-2">
                  Add each available size or volume. Price adjustment is added to the base price.
                </p>
                <FormControl>
                  <div className="flex flex-col gap-4">
                    {sizeInputs.map((size, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 gap-4 rounded-lg border bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-4 items-start"
                      >
                        <div className="space-y-2">
                          <FormLabel className="text-xs">Size / Volume</FormLabel>
                          <Input
                            placeholder="e.g. 42ml, 350ml, 560ml"
                            value={size.name}
                            onChange={(e) =>
                              handleSizeChange(idx, "name", e.target.value)
                            }
                          />
                        </div>

                        <div className="space-y-2">
                          <FormLabel className="text-xs">
                            Size Price
                          </FormLabel>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="e.g. 29.99 (0 = base price)"
                            value={size.priceChange}
                            onChange={(e) =>
                              handleSizeChange(
                                idx,
                                "priceChange",
                                Number(e.target.value)
                              )
                            }
                          />
                        </div>

                        <div className="space-y-2">
                          <FormLabel className="text-xs">
                            Description
                          </FormLabel>
                          <Input
                            placeholder="Optional size description"
                            value={size.description || ""}
                            onChange={(e) =>
                              handleSizeChange(
                                idx,
                                "description",
                                e.target.value
                              )
                            }
                          />
                        </div>

                        <div className="flex items-end">
                          <Button
                            type="button"
                            variant="destructive"
                            onClick={() => handleRemoveSize(idx)}
                            className="mt-6"
                          >
                            Remove Size
                          </Button>
                        </div>
                      </div>
                    ))}
                    <Button
                      type="button"
                      onClick={handleAddSize}
                      className="w-fit"
                    >
                      Add New Size
                    </Button>
                  </div>
                </FormControl>
                <FormMessage className="text-red-1" />
              </FormItem>
            )}
          />
          {shows("specifications") && (
            <FormField
              control={form.control}
              name="specifications"
              render={() => (
                <FormItem className="col-span-3">
                  <FormLabel>Specifications</FormLabel>
                  <FormControl>
                    <div className="flex flex-col gap-4">
                      {specificationInputs.map((spec, idx) => (
                        <div
                          key={idx}
                          className="flex gap-4 items-end border p-4 rounded-lg bg-gray-50"
                        >
                          <div className="space-y-2 flex-1">
                            <FormLabel className="text-xs">Name</FormLabel>
                            <Input
                              placeholder="e.g. Shelf Life"
                              value={spec.name}
                              onChange={(e) =>
                                handleSpecificationChange(idx, "name", e.target.value)
                              }
                            />
                          </div>

                          <div className="space-y-2 flex-1">
                            <FormLabel className="text-xs">Value</FormLabel>
                            <Input
                              placeholder="e.g. 12 months"
                              value={spec.value}
                              onChange={(e) =>
                                handleSpecificationChange(idx, "value", e.target.value)
                              }
                            />
                          </div>

                          <Button
                            type="button"
                            variant="destructive"
                            onClick={() => handleRemoveSpecification(idx)}
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        onClick={handleAddSpecification}
                        className="w-fit"
                      >
                        Add Specification
                      </Button>
                    </div>
                  </FormControl>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
          )}
            <FormField
            control={form.control}
            name="isBundle"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between space-y-0 rounded-md border p-4">
                <div className="space-y-1 pr-4">
                  <FormLabel>
                    Is this a Bundle Product?
                  </FormLabel>
                  <p className="text-sm text-muted-foreground">
                    Check this if this product offers multiple bundle options.
                  </p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          {form.watch("isBundle") && (
            <FormField
              control={form.control}
              name="bundleProducts"
              render={() => (
                <FormItem className="col-span-3">
                  <FormLabel>Bundle Items</FormLabel>
                  <FormControl>
                    <div className="flex flex-col gap-6">
                      {bundleInputs.map((item, idx) => (
                        <div
                          key={idx}
                          className="border p-6 rounded-xl bg-gray-50 space-y-4 shadow-sm"
                        >
                          <div className="flex justify-between items-center mb-2">
                            <h4 className="font-semibold text-lg">Bundle Item #{idx + 1}</h4>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => handleRemoveBundleProduct(idx)}
                            >
                              Remove Item
                            </Button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div className="space-y-2">
                              <FormLabel className="text-xs">Name</FormLabel>
                              <Input
                                placeholder="Item Name"
                                value={item.name}
                                onChange={(e) =>
                                  handleBundleProductChange(idx, "name", e.target.value)
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              <FormLabel className="text-xs">Edition</FormLabel>
                              <Input
                                placeholder="e.g. Starter Pack"
                                value={item.edition}
                                onChange={(e) =>
                                  handleBundleProductChange(idx, "edition", e.target.value)
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              <FormLabel className="text-xs">Price ($)</FormLabel>
                              <Input
                                type="number"
                                placeholder="0.00"
                                value={item.price}
                                onChange={(e) =>
                                  handleBundleProductChange(idx, "price", Number(e.target.value))
                                }
                              />
                            </div>
                            <div className="space-y-2 col-span-1 md:col-span-2 lg:col-span-3">
                              <FormLabel className="text-xs">Image URL (Cloudinary)</FormLabel>
                              <div className="flex gap-2">
                                <Input
                                  placeholder="Paste URL here..."
                                  value={item.image}
                                  onChange={(e) =>
                                    handleBundleProductChange(idx, "image", e.target.value)
                                  }
                                />
                                <ImageUpload
                                  value={item.image ? [item.image] : []}
                                  onChange={(url) => handleBundleProductChange(idx, "image", url)}
                                  onRemove={() => handleBundleProductChange(idx, "image", "")}
                                />
                              </div>
                            </div>
                            <div className="space-y-2 col-span-1 md:col-span-2 lg:col-span-3">
                              <FormLabel className="text-xs">Description</FormLabel>
                              <Textarea
                                placeholder="Short description for this item"
                                value={item.description}
                                rows={2}
                                onChange={(e) =>
                                  handleBundleProductChange(idx, "description", e.target.value)
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              <FormLabel className="text-xs">Brand</FormLabel>
                              <Input
                                placeholder="Brand"
                                value={item.brand}
                                onChange={(e) =>
                                  handleBundleProductChange(idx, "brand", e.target.value)
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              <FormLabel className="text-xs">Flavour</FormLabel>
                              <Input
                                placeholder="Flavour"
                                value={item.flavour}
                                onChange={(e) =>
                                  handleBundleProductChange(idx, "flavour", e.target.value)
                                }
                              />
                            </div>
                            <div className="space-y-2">
                              <FormLabel className="text-xs">Biological Source</FormLabel>
                              <Input
                                placeholder="Source"
                                value={item.biologicalSource}
                                onChange={(e) =>
                                  handleBundleProductChange(idx, "biologicalSource", e.target.value)
                                }
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                      <Button
                        type="button"
                        onClick={handleAddBundleProduct}
                        className="w-fit bg-blue-1 text-white hover:bg-blue-1/90"
                      >
                        Add Bundle Item
                      </Button>
                    </div>
                  </FormControl>
                  <FormMessage className="text-red-1" />
                </FormItem>
              )}
            />
          )}

        </FormSection>
        <FormSection title="Mix & match bundle" description="Let customers build their own bundle from a defined pool.">
          <FormField
            control={form.control}
            name="isMixAndMatch"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between space-y-0 rounded-md border p-4">
                <div className="space-y-1 pr-4">
                  <FormLabel>Is this a Mix &amp; Match product?</FormLabel>
                  <p className="text-sm text-muted-foreground">
                    Customers will pick N items from the pool you define below. The product&apos;s price becomes the bundle price.
                  </p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          {form.watch("isMixAndMatch") && (
            <>
              <FormField
                control={form.control}
                name="mixAndMatchSlots"
                render={({ field }) => (
                  <FormItem className="max-w-xs">
                    <FormLabel>Number of Slots (Pick any N)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={20}
                        placeholder="e.g. 3"
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                        onKeyDown={handleKeyPress}
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">
                      How many items can the customer select? (e.g. 3 for &quot;Pick Any 3&quot;)
                    </p>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="mixAndMatchProducts"
                render={() => (
                  <FormItem className="col-span-3">
                    <FormLabel>Product Pool (Items to Choose From)</FormLabel>
                    <p className="text-xs text-muted-foreground mb-2">
                      Add each product that the customer can choose from. Name and image are required.
                    </p>
                    <FormControl>
                      <div className="flex flex-col gap-4">
                        {mixAndMatchInputs.map((item, idx) => (
                          <div
                            key={item.id}
                            className="border p-5 rounded-xl bg-gray-50 space-y-3 shadow-sm"
                          >
                            <div className="flex justify-between items-center">
                              <h4 className="font-semibold">Pool Item #{idx + 1}</h4>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => handleRemoveMixAndMatchProduct(idx)}
                              >
                                Remove
                              </Button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <FormLabel className="text-xs">Name *</FormLabel>
                                <Input
                                  placeholder="e.g. Hot Honey"
                                  value={item.name}
                                  onChange={(e) => handleMixAndMatchProductChange(idx, "name", e.target.value)}
                                />
                              </div>
                              <div className="space-y-2">
                                <FormLabel className="text-xs">Flavour / Type</FormLabel>
                                <Input
                                  placeholder="e.g. Wildflower, Chili"
                                  value={item.flavour || ""}
                                  onChange={(e) => handleMixAndMatchProductChange(idx, "flavour", e.target.value)}
                                />
                              </div>
                              <div className="space-y-2">
                                <FormLabel className="text-xs">Edition / Label</FormLabel>
                                <Input
                                  placeholder="e.g. 250ml, Limited"
                                  value={item.edition || ""}
                                  onChange={(e) => handleMixAndMatchProductChange(idx, "edition", e.target.value)}
                                />
                              </div>
                              <div className="space-y-2 col-span-1 md:col-span-2">
                                <FormLabel className="text-xs">Image URL (Cloudinary) *</FormLabel>
                                <div className="flex gap-2">
                                  <Input
                                    placeholder="Paste image URL here..."
                                    value={item.image}
                                    onChange={(e) => handleMixAndMatchProductChange(idx, "image", e.target.value)}
                                  />
                                  <ImageUpload
                                    value={item.image ? [item.image] : []}
                                    onChange={(url) => handleMixAndMatchProductChange(idx, "image", url)}
                                    onRemove={() => handleMixAndMatchProductChange(idx, "image", "")}
                                  />
                                </div>
                              </div>
                              <div className="space-y-2 col-span-1 md:col-span-2">
                                <FormLabel className="text-xs">Short Description</FormLabel>
                                <Input
                                  placeholder="Optional short description"
                                  value={item.description || ""}
                                  onChange={(e) => handleMixAndMatchProductChange(idx, "description", e.target.value)}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                        <Button
                          type="button"
                          onClick={handleAddMixAndMatchProduct}
                          className="w-fit bg-blue-1 text-white hover:bg-blue-1/90"
                        >
                          Add Pool Item
                        </Button>
                      </div>
                    </FormControl>
                    <FormMessage className="text-red-1" />
                  </FormItem>
                )}
              />
            </>
          )}
        </FormSection>

        <StickyFormActions>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/products")}
            className="w-full sm:w-auto"
          >
            Discard
          </Button>
          <Button type="submit" className="w-full bg-slate-900 text-white sm:w-auto">
            Save
          </Button>
        </StickyFormActions>
      </form>
    </Form>
  );
};

export default ProductForm;
