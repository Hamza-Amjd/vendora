import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { tenantCloudinary } from "@/lib/platform/tenants";

export const runtime = "nodejs";

export async function OPTIONS(req: NextRequest) {
  return await withCors(req, new NextResponse(null, { status: 204 }));
}

/**
 * Public tenant file upload endpoint.
 *
 * Accepts multipart/form-data containing a file (under key "file" or "image"),
 * securely uploads it to Cloudinary using the tenant's configured credentials,
 * and returns { url: string, secure_url: string }.
 *
 * The storefront never needs direct access to Cloudinary credentials.
 */
export async function POST(req: NextRequest) {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return withCors(
        req,
        NextResponse.json({ message: "Invalid form data" }, { status: 400 })
      );
    }

    const file = formData.get("file") || formData.get("image");
    if (!file || !(file instanceof Blob)) {
      return withCors(
        req,
        NextResponse.json({ message: "No file provided" }, { status: 400 })
      );
    }

    // Limit to 10MB
    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return withCors(
        req,
        NextResponse.json({ message: "File exceeds 10MB limit" }, { status: 400 })
      );
    }

    const cloudinaryConfig = tenantCloudinary(ctx.tenant);
    const cloudName =
      cloudinaryConfig.cloudName ||
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ||
      "ddvrcgcol";
    const uploadPreset =
      cloudinaryConfig.uploadPreset ||
      process.env.CLOUDINARY_UPLOAD_PRESET ||
      "khatighee";

    if (!cloudName || !uploadPreset) {
      return withCors(
        req,
        NextResponse.json(
          { message: "Cloudinary is not configured for this store." },
          { status: 500 }
        )
      );
    }

    const cldFormData = new FormData();
    cldFormData.append("file", file);
    cldFormData.append("upload_preset", uploadPreset);

    const cldRes = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: "POST",
        body: cldFormData,
      }
    );

    const cldData = await cldRes.json().catch(() => null);

    if (!cldRes.ok || !cldData?.secure_url) {
      const msg = cldData?.error?.message || `Cloudinary error HTTP ${cldRes.status}`;
      console.error("[upload_POST] Cloudinary upload failed:", msg);
      return withCors(
        req,
        NextResponse.json({ message: `Upload failed: ${msg}` }, { status: 502 })
      );
    }

    return withCors(
      req,
      NextResponse.json(
        {
          url: cldData.secure_url,
          secure_url: cldData.secure_url,
          public_id: cldData.public_id,
        },
        { status: 200 }
      )
    );
  } catch (err) {
    console.error("[upload_POST]", err);
    return withCors(
      req,
      NextResponse.json({ message: "Internal server error" }, { status: 500 })
    );
  }
}
