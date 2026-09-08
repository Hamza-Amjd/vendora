import { NextResponse } from "next/server";
import { clearSessionCookies } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function POST() {
  try {
    const response = NextResponse.json({ message: "Logged out successfully" }, { status: 200 });
    return clearSessionCookies(response);
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
