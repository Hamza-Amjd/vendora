import { NextResponse } from "next/server";
import { connectToDB } from "@/lib/mongoDB";
import WholesaleRequest from "@/lib/models/WholesaleRequest";

export async function GET() {
  try {
    await connectToDB();

    const [total, pending, reviewed, approved, rejected, completed] =
      await Promise.all([
        WholesaleRequest.countDocuments(),
        WholesaleRequest.countDocuments({ status: "pending" }),
        WholesaleRequest.countDocuments({ status: "reviewed" }),
        WholesaleRequest.countDocuments({ status: "approved" }),
        WholesaleRequest.countDocuments({ status: "rejected" }),
        WholesaleRequest.countDocuments({ status: "completed" }),
      ]);

    return NextResponse.json({
      total,
      pending,
      reviewed,
      approved,
      rejected,
      completed,
    });
  } catch (error: any) {
    console.error("Error fetching wholesale stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch wholesale stats" },
      { status: 500 }
    );
  }
}
