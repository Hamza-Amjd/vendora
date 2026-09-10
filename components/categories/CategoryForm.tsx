"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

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
import ImageUpload from "../custom ui/ImageUpload";
import FormSection from "@/components/layout/FormSection";
import StickyFormActions from "@/components/layout/StickyFormActions";
import MultiText from "../custom ui/MultiText";
import { CategoryType } from "@/lib/types";
import { useStoreConfig } from "@/components/providers/StoreConfigProvider";
import { isProductFieldEnabled } from "@/lib/product-fields";
import {
  PRODUCT_KINDS,
  PRODUCT_KIND_LABELS,
  type ProductKind,
} from "@/lib/product-kind";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const formSchema = z.object({
  name: z.string().min(2).max(50),
  image: z.string(),
  type: z.enum(["standard", "custom", "blindbox"]),
  subs: z.array(z.string()),
});

export type CategoryFormValues = z.infer<typeof formSchema>;

interface CategoryFormProps {
  initialData?: CategoryType | null;
  onSubmit?: (data: CategoryFormValues) => void;
}

const CategoryForm: React.FC<CategoryFormProps> = ({ initialData, onSubmit }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const { productFields } = useStoreConfig();
  const typedCatalog = isProductFieldEnabled(productFields, "productType");

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialData
      ? {
          name: initialData.name,
          image: initialData.image || "",
          type: (initialData.type as ProductKind) || "standard",
          subs: initialData.subs || [],
        }
      : {
          name: "",
          image: "",
          type: "standard",
          subs: [],
        },
  });

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
    }
  };

  const onFormSubmit = async (values: CategoryFormValues) => {
    try {
      setLoading(true);
      const payload = typedCatalog
        ? {
            name: values.name,
            image: values.image,
            type: values.type,
            subs: values.subs || [],
          }
        : { name: values.name, image: values.image };
      if (onSubmit) {
        await onSubmit(payload as CategoryFormValues);
      } else {
        const url = initialData
          ? `/api/categories/${initialData._id}`
          : "/api/categories";
        const res = await fetch(url, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          toast.success(`Category ${initialData ? "updated" : "created"}`);
          router.push("/categories");
        }
      }
    } catch (err) {
      console.log("[categories_POST]", err);
      toast.error("Something went wrong! Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onFormSubmit)} className="space-y-5 pb-4">
        <FormSection title="Category details" description="Name and image shown in the storefront catalog.">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input placeholder="Name" {...field} onKeyDown={handleKeyPress} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {typedCatalog && (
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Catalog type</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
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
                  <p className="text-xs text-muted-foreground">
                    Products of this type will list this category.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          {typedCatalog && (
            <FormField
              control={form.control}
              name="subs"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Subcategories</FormLabel>
                  <FormControl>
                    <MultiText
                      placeholder="Add a subcategory and press Enter, or paste comma-separated names"
                      value={field.value || []}
                      onChange={(sub) => {
                        const parts = sub
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean);
                        const current = field.value || [];
                        field.onChange([...current, ...parts.filter((p) => !current.includes(p))]);
                      }}
                      onRemove={(sub) =>
                        field.onChange((field.value || []).filter((s) => s !== sub))
                      }
                    />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    Optional. Leave empty if this category has no subcategories.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          <FormField
            control={form.control}
            name="image"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Image</FormLabel>
                <FormControl>
                  <ImageUpload
                    value={field.value ? [field.value] : []}
                    onChange={(url) => field.onChange(url)}
                    onRemove={() => field.onChange("")}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>
        <StickyFormActions>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/categories")}
            className="w-full sm:w-auto"
          >
            Discard
          </Button>
          <Button type="submit" className="w-full bg-slate-900 text-white sm:w-auto" disabled={loading}>
            {loading ? "Saving..." : "Save"}
          </Button>
        </StickyFormActions>
      </form>
    </Form>
  );
};

export default CategoryForm;
