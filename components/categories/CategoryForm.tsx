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
import { CategoryType } from "@/lib/types";

const formSchema = z.object({
  name: z.string().min(2).max(50),
  image: z.string(),
});

interface CategoryFormProps {
  initialData?: CategoryType | null;
  onSubmit?: (data: { name: string; image: string }) => void;
}

const CategoryForm: React.FC<CategoryFormProps> = ({ initialData, onSubmit }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: initialData
      ? initialData
      : {
          name: "",
          image: "",
        },
  });

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
    }
  };

  const onFormSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      setLoading(true);
      if (onSubmit) {
        await onSubmit(values);
      } else {
        const url = initialData
          ? `/api/categories/${initialData._id}`
          : "/api/categories";
        const res = await fetch(url, {
          method: "POST",
          body: JSON.stringify(values),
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
