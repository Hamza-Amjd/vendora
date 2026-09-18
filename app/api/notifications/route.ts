import { NextRequest, NextResponse } from "next/server";

import { requireAdmin } from "@/lib/api-auth";
import { resolveNotificationScope } from "@/lib/notifications";
import { platformModels } from "@/lib/platform/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;

    const scope = await resolveNotificationScope(req, auth.session);
    if (!scope) {
      return NextResponse.json({ notifications: [], total: 0, page: 1, totalPages: 0 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "20")));
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const skip = (page - 1) * limit;

    const { Notification } = await platformModels();
    const query: Record<string, unknown> = { tenantSlug: scope.tenantSlug };
    if (unreadOnly) {
      query.readBy = { $not: { $elemMatch: { user: scope.adminUserId } } };
    }

    const [docs, total] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Notification.countDocuments(query),
    ]);

    const notifications = docs.map((doc: any) => ({
      id: String(doc._id),
      type: doc.type,
      title: doc.title,
      message: doc.message,
      link: doc.link,
      relatedId: doc.relatedId,
      relatedType: doc.relatedType,
      data: doc.data,
      createdAt: doc.createdAt,
      read: (doc.readBy || []).some((r: any) => String(r.user) === scope.adminUserId),
    }));

    return NextResponse.json({
      notifications,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error: any) {
    console.error("Error fetching notifications:", error);
    return NextResponse.json({ error: "Failed to fetch notifications" }, { status: 500 });
  }
}
