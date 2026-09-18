import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  return NextResponse.json({ publicKey: process.env.VAPID_PUBLIC_KEY || "" });
}
