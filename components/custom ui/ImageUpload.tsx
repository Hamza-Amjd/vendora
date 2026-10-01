"use client";

import { useState } from "react";
import { CldUploadWidget } from "next-cloudinary";
import { Plus, Trash } from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "../ui/button";
import { Input } from "../ui/input";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface ImageUploadProps {
  value: string[];
  onChange: (value: string) => void;
  onRemove: (value: string) => void;
}

function secureUrlFromUpload(result: unknown): string | undefined {
  if (!result || typeof result !== "object") return undefined;
  const info = (result as { info?: unknown }).info;
  if (!info || typeof info !== "object") return undefined;
  const url = (info as { secure_url?: unknown }).secure_url;
  return typeof url === "string" && url.length > 0 ? url : undefined;
}

const ImageUpload: React.FC<ImageUploadProps> = ({
  onChange,
  onRemove,
  value = [],
}) => {
  const [imageUrl, setImageUrl] = useState("");
  const trimmedUrl = imageUrl.trim();
  const isDuplicate = trimmedUrl.length > 0 && value.includes(trimmedUrl);

  const addUrl = (url: string, { silent = false } = {}) => {
    const next = url.trim();
    if (!next) return;
    if (value.includes(next)) {
      if (!silent) toast.error("That image is already added");
      setImageUrl(next);
      return;
    }
    onChange(next);
    setImageUrl(next);
  };

  const addImageFromUrl = () => addUrl(imageUrl);

  const handleRemove = (url: string) => {
    onRemove(url);
    if (trimmedUrl === url) setImageUrl("");
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        {value.map((url) => {
          const isSelected = trimmedUrl === url;
          return (
            <div key={url} className="relative w-[200px] h-[200px]">
              <button
                type="button"
                onClick={() => setImageUrl(url)}
                aria-pressed={isSelected}
                title="Select to copy URL"
                className={cn(
                  "absolute inset-0 overflow-hidden rounded-lg text-left transition-shadow",
                  isSelected
                    ? "ring-2 ring-blue-1 ring-offset-2"
                    : "ring-1 ring-transparent hover:ring-grey-1"
                )}
              >
                <Image
                  src={url}
                  alt="Uploaded image"
                  className="object-cover"
                  fill
                  sizes="200px"
                  unoptimized
                />
              </button>
              <div className="absolute top-0 right-0 z-10">
                <Button
                  type="button"
                  onClick={() => handleRemove(url)}
                  size="sm"
                  className="bg-red-1 text-white"
                >
                  <Trash className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 mt-4">
        <Input
          placeholder="Image URL"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addImageFromUrl();
            }
          }}
        />

        <Button
          type="button"
          onClick={addImageFromUrl}
          disabled={!trimmedUrl || isDuplicate}
          className="bg-grey-1 text-white"
        >
          Add
        </Button>

        <CldUploadWidget
          uploadPreset="khatighee"
          options={{
            sources: ["local", "url", "camera"],
            multiple: true,
            maxFiles: 10,
          }}
          onSuccess={(result) => {
            const url = secureUrlFromUpload(result);
            if (url) addUrl(url, { silent: true });
          }}
          onQueuesEnd={(_result, { widget }) => {
            widget?.close();
          }}
        >
          {({ open }) => (
            <Button
              type="button"
              disabled={!open}
              onClick={() => open()}
              className="bg-grey-1 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Upload Image
            </Button>
          )}
        </CldUploadWidget>
      </div>
    </div>
  );
};

export default ImageUpload;
