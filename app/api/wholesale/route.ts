import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { getStoreConfig } from "@/lib/store-config";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { sendMail } from "@/lib/mailer";
import { getTenantSecrets } from "@/lib/platform/tenants";
import { getWholesaleConfirmationTemplate } from "@/lib/email-templates";
import { createNotification } from "@/lib/notifications";

export async function POST(req: NextRequest) {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { WholesaleRequest } = ctx.models;
    
    const body = await req.json();

    const config = await getStoreConfig(ctx);
    const minQuantity = config.wholesale.minQuantity;
    const products = Array.isArray(body.products) ? body.products : [];
    const belowMinimum = products.find((p: any) => Number(p?.quantity) < minQuantity);
    if (belowMinimum) {
      return withCors(req, NextResponse.json(
        { message: `Minimum order quantity is ${minQuantity} per product.` },
        { status: 400 }
      ));
    }

    const PAYMENT_METHOD_MAP: Record<string, string> = {
      "vorauszahlung": "Pre-payment (advance)",
      "pre-payment (advance)": "Pre-payment (advance)",
      "pre-payment": "Pre-payment (advance)",
      "advance": "Pre-payment (advance)",
      "rechnung": "Pay after confirmation (invoice)",
      "pay after confirmation (invoice)": "Pay after confirmation (invoice)",
      "invoice": "Pay after confirmation (invoice)",
      "banküberweisung": "Bank transfer",
      "bank transfer": "Bank transfer",
      "kreditkarte": "Credit card",
      "credit card": "Credit card",
      "nachnahme": "Pay on delivery",
      "pay on delivery": "Pay on delivery",
    };

    if (body.paymentMethod && typeof body.paymentMethod === "string") {
      const normalized = PAYMENT_METHOD_MAP[body.paymentMethod.toLowerCase().trim()];
      if (normalized) {
        body.paymentMethod = normalized;
      }
    }

    // Create new wholesale request
    const wholesaleRequest = await WholesaleRequest.create(body);

    // Prepare email contents. The admin address is this store's own SMTP user -
    // it used to be one hardcoded mailbox, which received every tenant's leads.
    const adminEmail = getTenantSecrets(ctx.tenant).smtpUser;
    const subjectAdmin = `New wholesale request from ${body.contactName || body.email}`;
    const htmlAdmin = `
      <h2>New Wholesale Request</h2>
      <p><strong>Contact:</strong> ${body.contactName}</p>
      <p><strong>Email:</strong> ${body.email}</p>
      <p><strong>Phone:</strong> ${body.phone}</p>
      <p><strong>Address:</strong> ${body.address}, ${body.city}, ${body.postalCode}, ${body.country}</p>
      <h3>Products</h3>
      <pre>${JSON.stringify(body.products || [], null, 2)}</pre>
      <p>Request ID: ${wholesaleRequest._id}</p>
    `;

    // Send admin notification (fire-and-forget but log errors)
    if (adminEmail) {
      sendMail(ctx.tenant, adminEmail, subjectAdmin, htmlAdmin).catch((err) => {
        console.error("Failed to send admin email:", err);
      });
    }

    createNotification({
      tenantSlug: ctx.tenant.slug,
      type: "wholesale.created",
      title: "New wholesale request",
      message: `${body.contactName || body.email} submitted a wholesale request`,
      link: `/wholesale/${wholesaleRequest._id}`,
      relatedId: String(wholesaleRequest._id),
      relatedType: "wholesaleRequest",
      data: { contactName: body.contactName, email: body.email },
    }).catch((err) => console.error("Failed to create wholesale notification:", err));

    // Send confirmation to user (branded template)
    if (body.email) {
      const subjectUser = `We received your wholesale request – #${wholesaleRequest._id.toString().slice(-6).toUpperCase()}`;
      const htmlUser = getWholesaleConfirmationTemplate(wholesaleRequest, (await getStoreConfig(ctx)).region);
      sendMail(ctx.tenant, body.email, subjectUser, htmlUser).catch((err) => {
        console.error("Failed to send confirmation email to user:", err);
      });
    }
    
    return NextResponse.json(
      { 
        message: "Wholesale request submitted successfully", 
        id: wholesaleRequest._id 
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Error submitting wholesale request:", error);
    return NextResponse.json(
      { error: "Failed to submit wholesale request" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdmin(req);
    if (auth.error) return auth.error;
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const { WholesaleRequest } = ctx.models;
    
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const search = searchParams.get("search")?.trim();
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {};
    if (status && status !== "all") {
      query.status = status;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [
        { contactName: regex },
        { email: regex },
        { phone: regex },
      ];
    }

    const wholesaleRequests = await WholesaleRequest.find(query)
      .populate("products.productId")
      .sort({ submittedAt: -1 })
      .skip(skip)
      .limit(limit);
    
    const total = await WholesaleRequest.countDocuments(query);
    
    return NextResponse.json({
      wholesaleRequests,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error: any) {
    console.error("Error fetching wholesale requests:", error);
    return NextResponse.json(
      { error: "Failed to fetch wholesale requests" },
      { status: 500 }
    );
  }
}
