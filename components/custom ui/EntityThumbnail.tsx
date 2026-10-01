"use client";

import Image from "next/image";
import { ImageIcon, User } from "lucide-react";

import { cn } from "@/lib/utils";

type EntityThumbnailProps = {
  src?: string | null;
  alt: string;
  fallback?: string;
  className?: string;
  size?: number;
  isAvatar?: boolean;
};

export const initialsFrom = (value?: string | null): string => {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed || trimmed.toUpperCase() === "N/A") return "";

  // If already 1-2 characters (e.g. pre-computed initials), return uppercase
  if (trimmed.length <= 2) return trimmed.toUpperCase();

  // If it's an email address, extract initials from the local part before '@'
  const text = trimmed.includes("@") ? trimmed.split("@")[0] : trimmed;

  // Split on whitespace, dots, underscores, hyphens
  const parts = text.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) {
    const letters = parts[0].replace(/[^a-zA-Z0-9]/g, "");
    return letters.slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const EntityThumbnail = ({
  src,
  alt,
  fallback,
  className,
  size = 40,
  isAvatar,
}: EntityThumbnailProps) => {
  const shapeClass = isAvatar ? "rounded-full" : "rounded-lg";

  if (src) {
    return (
      <Image
        src={src}
        alt={alt}
        width={size}
        height={size}
        unoptimized
        className={cn(
          "shrink-0 border border-border object-cover",
          shapeClass,
          className
        )}
        style={{ width: size, height: size }}
      />
    );
  }

  const label = initialsFrom(fallback) || initialsFrom(alt);

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden border border-border bg-muted text-[11px] font-semibold text-muted-foreground select-none",
        shapeClass,
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {label ? (
        <span className="truncate tracking-wider">{label}</span>
      ) : isAvatar ? (
        <User className="h-4 w-4 text-muted-foreground" />
      ) : (
        <ImageIcon className="h-4 w-4 text-muted-foreground" />
      )}
    </div>
  );
};

export default EntityThumbnail;
