"use client";

import Image from "next/image";
import { ImageIcon } from "lucide-react";

import { cn } from "@/lib/utils";

type EntityThumbnailProps = {
  src?: string | null;
  alt: string;
  fallback?: string;
  className?: string;
  size?: number;
};

const initialsFrom = (value: string) => {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const EntityThumbnail = ({
  src,
  alt,
  fallback,
  className,
  size = 40,
}: EntityThumbnailProps) => {
  if (src) {
    return (
      <Image
        src={src}
        alt={alt}
        width={size}
        height={size}
        unoptimized
        className={cn(
          "shrink-0 rounded-lg border border-border object-cover",
          className
        )}
        style={{ width: size, height: size }}
      />
    );
  }

  const label = fallback ?? initialsFrom(alt);

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-[11px] font-semibold text-muted-foreground",
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {label ? label : <ImageIcon className="h-4 w-4 text-muted-foreground" />}
    </div>
  );
};

export default EntityThumbnail;
