import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext, withCors } from "@/lib/tenant-context";
import { getStripe } from "@/lib/stripe";
import { getTenantSecrets } from "@/lib/platform/tenants";
import { getStoreConfig } from "@/lib/store-config";
import { fromMinorUnits } from "@/lib/currency";
import { redeemCode } from "@/lib/campaigns/codes";
import mongoose from "mongoose";

export const runtime = "nodejs";

export const POST = async (req: NextRequest) => {
  try {
    const { ctx, error } = await requireTenantContext(req);
    if (error) return error;
    const stripe = getStripe(ctx.tenant);
    const { stripeWebhookSecret } = getTenantSecrets(ctx.tenant);

    if (!stripeWebhookSecret) {
      console.error(`[webhooks] ${ctx.tenant.slug}: no webhook secret configured`);
      return new NextResponse("Webhook not configured", { status: 500 });
    }

    const rawSecret = stripeWebhookSecret?.trim();
    const rawBody = await req.text();
    const signature = req.headers.get("Stripe-Signature") as string;

    let event;
    try {
      event = stripe.webhooks.constructEvent(
        rawBody,
        signature,
        rawSecret
      );
    } catch (err: any) {
      console.error(`Webhook signature verification failed: ${err.message}`);
      return new NextResponse(`Webhook Error: ${err.message}`, { status: 400 });
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as any;
      console.log("Stripe Webhook: checkout.session.completed", session.id);

      // Verify that this checkout session belongs to the current tenant.
      // In multi-tenant environments where stores may share a Stripe account,
      // Stripe broadcasts events to all registered webhook endpoints on that account.
      const eventTenantSlug = session.metadata?.tenant || session.metadata?.tenantSlug;
      if (eventTenantSlug && eventTenantSlug !== ctx.tenant.slug) {
        console.log(
          `[webhooks] Skipping session ${session.id}: belongs to tenant '${eventTenantSlug}', but received at tenant '${ctx.tenant.slug}'`
        );
        return new NextResponse("Ignored: event belongs to different tenant", { status: 200 });
      }

      // Pantry Club / subscription checkouts — recorded as Subscription docs, not Orders,
      // since recurring billing is Stripe-only and shown as its own admin section.
      if (session.mode === "subscription" || session.metadata?.orderType === "subscription") {
        console.log("Stripe Webhook: Pantry Club subscription completed", {
          sessionId: session.id,
          subscription: session.subscription,
          customerEmail: session.customer_details?.email,
        });

        try {
          const { Subscription } = ctx.models;
          const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
          await Subscription.findOneAndUpdate(
            { stripeSubscriptionId: subscriptionId },
            {
              customerEmail: session.customer_details?.email,
              customerName: session.customer_details?.name || "N/A",
              phone: session.customer_details?.phone || "",
              stripeCustomerId: typeof session.customer === "string" ? session.customer : session.customer?.id,
              stripeSubscriptionId: subscriptionId,
              stripeSessionId: session.id,
              status: "active",
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
          );
        } catch (subErr) {
          console.error("Failed to record Pantry Club subscription:", subErr);
        }

        return new NextResponse("Subscription recorded", { status: 200 });
      }

      const { Customer, Order, Product, Campaign, CampaignCode } = ctx.models;

      // Idempotency: Stripe retries this webhook on timeout or a non-2xx
      // response, and re-running the code below would both create a
      // duplicate Order and decrement stock a second time. Bail out early
      // if we've already recorded this session.
      const existing = await Order.exists({ stripeSessionId: session.id });
      if (existing) {
        console.log(`[webhooks] Order already recorded for session ${session.id}, skipping`);
        return new NextResponse("Already processed", { status: 200 });
      }

      const { region } = await getStoreConfig(ctx);

      // Expand line items to get full product data and metadata
      let retrieveSession;
      try {
        retrieveSession = await stripe.checkout.sessions.retrieve(
          session.id,
          { expand: ["line_items.data.price.product", "payment_intent"] }
        );
      } catch (err: any) {
        console.error(`Failed to retrieve/expand session ${session.id}:`, err);
        throw err;
      }

      const customerInfo = {
        name: session?.customer_details?.name || "N/A",
        email: session?.customer_details?.email,
        phone: session?.customer_details?.phone || "",
      };

      const shippingAddress = {
        name: retrieveSession?.shipping_details?.name || customerInfo.name,
        line1: retrieveSession?.shipping_details?.address?.line1 || "N/A",
        line2: retrieveSession?.shipping_details?.address?.line2 || "",
        city: retrieveSession?.shipping_details?.address?.city || "N/A",
        state: retrieveSession?.shipping_details?.address?.state || "N/A",
        postalCode: retrieveSession?.shipping_details?.address?.postal_code || "N/A",
        country: retrieveSession?.shipping_details?.address?.country || "N/A",
        phone: retrieveSession?.shipping_details?.phone || customerInfo.phone || "",
      };

      const lineItems = retrieveSession?.line_items?.data || [];
      console.log(`Processing ${lineItems.length} line items`);

      // Fallback tenant verification for legacy sessions where metadata.tenant was not stamped:
      // If product IDs are present in regular line items but none exist in this store's Product collection,
      // the order was placed on a different store sharing the same Stripe account.
      if (!eventTenantSlug && session.metadata?.orderType !== "custom") {
        const productIds = lineItems
          .map((item: any) => {
            const prod = item.price?.product;
            const meta = typeof prod === "object" ? prod?.metadata : {};
            return meta?.productId;
          })
          .filter((id: any) => id && mongoose.Types.ObjectId.isValid(id));

        if (productIds.length > 0) {
          const matchingCount = await Product.countDocuments({ _id: { $in: productIds } });
          if (matchingCount === 0) {
            console.warn(
              `[webhooks] Skipping session ${session.id}: none of product IDs [${productIds.join(", ")}] exist in store '${ctx.tenant.slug}'`
            );
            return new NextResponse("Ignored: products do not belong to this tenant", { status: 200 });
          }
        }
      }

      const orderItems = await Promise.all(lineItems.map(async (item: any) => {
        const productData = item.price.product;
        // Safety check for metadata
        const metadata = (typeof productData === 'object' ? productData?.metadata : {}) || {};

        console.log(`Item: ${item.id}, ProductType: ${metadata.productType}`);

        if (metadata.productType === "custom") {
          return {
            isCustom: true,
            customName: metadata.customProductName || "Custom Product",
            customDescription: metadata.customDescription || "",
            customSpecs: metadata.customizations || "",
            title: metadata.customProductName || "Custom Product",
            image: "", // Custom products might not have an image yet
            price: fromMinorUnits(item.price.unit_amount, region.currency),
            quantity: item.quantity,
          };
        } else {
          // Regular product
          const productId = metadata.productId;
          console.log(`Regular product ID: ${productId}`);

          const title = (typeof productData === 'object' ? productData.name : "Product") || "Product";
          const image = (typeof productData === 'object' ? productData.images?.[0] : "") || "";
          const price = fromMinorUnits(item.price.unit_amount, region.currency);

          // Decrement stock only if productId is valid
          if (productId && mongoose.Types.ObjectId.isValid(productId)) {
            try {
              const updatedProduct = await Product.findByIdAndUpdate(productId, {
                $inc: { stock: -item.quantity }
              });
              if (!updatedProduct) {
                console.warn(`Product ${productId} not found during stock update`);
              }
            } catch (stockErr) {
              console.error(`Failed to update stock for product ${productId}:`, stockErr);
            }
          } else {
            console.warn(`Invalid or missing productId in metadata for item: ${item.id}`);
          }

          return {
            product: (productId && mongoose.Types.ObjectId.isValid(productId)) ? productId : undefined,
            title,
            image,
            price,
            color: metadata.color || "N/A",
            size: metadata.size || "N/A",
            quantity: item.quantity,
            // Set only by server-mode checkout (lib/pricing/stripe-session.ts)
            // — undefined on every legacy/Phase-1 line, so the field is
            // simply absent in the saved document rather than 0.
            ...(metadata.productType === "gift" ? { isGift: true } : {}),
            ...(metadata.discount ? { discountAmount: fromMinorUnits(Number(metadata.discount) || 0, region.currency) } : {}),
          };
        }
      }));

      // Prefer the retrieved session: webhook payloads often omit shipping_cost / total_details.
      const shippingCents =
        retrieveSession.shipping_cost?.amount_total ??
        retrieveSession.total_details?.amount_shipping ??
        session.shipping_cost?.amount_total ??
        session.total_details?.amount_shipping ??
        0;
      let taxAmount = fromMinorUnits(
        retrieveSession.total_details?.amount_tax ?? session.total_details?.amount_tax ?? 0,
        region.currency
      );
      let discountAmount = fromMinorUnits(
        retrieveSession.total_details?.amount_discount ?? session.total_details?.amount_discount ?? 0,
        region.currency
      );
      let invoiceUrl = "";

      const invoiceId = retrieveSession.invoice || session.invoice;
      if (invoiceId) {
        try {
          const invoice = await stripe.invoices.retrieve(invoiceId as string);
          invoiceUrl = invoice.hosted_invoice_url || "";
          if (!taxAmount && invoice.tax) taxAmount = fromMinorUnits(invoice.tax, region.currency);
          if (!discountAmount && invoice.total_discount_amounts) {
            discountAmount = fromMinorUnits(
              invoice.total_discount_amounts.reduce((sum: number, d: any) => sum + d.amount, 0),
              region.currency
            );
          }
        } catch (invoiceErr) {
          console.error("Failed to retrieve invoice:", invoiceErr);
        }
      }

      console.log("Creating new order in database...");
      const newOrder = new Order({
        customerEmail: customerInfo.email,
        products: orderItems,
        shippingAddress,
        shippingRate: retrieveSession.shipping_cost?.shipping_rate || session.shipping_cost?.shipping_rate,
        shippingAmount: fromMinorUnits(shippingCents, region.currency),
        totalAmount: fromMinorUnits(retrieveSession.amount_total ?? session.amount_total ?? 0, region.currency),
        taxAmount,
        discountAmount,
        stripeSessionId: session.id,
        paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id,
        invoiceUrl: invoiceUrl,
        paymentStatus: "Paid",
        paymentMethod: "Stripe",
        createdAt: new Date(),
      });

      await newOrder.save();
      console.log("Order created successfully:", newOrder._id);

      // Campaigns bookkeeping — only for sessions built by server-mode
      // checkout (lib/pricing/stripe-session.ts sets metadata.pricing).
      // Wrapped so any failure here never blocks order creation itself.
      if (session.metadata?.pricing === "server") {
        try {
          const appliedRaw = String(session.metadata?.applied || "");
          const entries = appliedRaw
            .split(",")
            .filter(Boolean)
            .map((entry: string) => {
              const [id, amount, shippingDiscount, codeId] = entry.split(":");
              return {
                id,
                amount: fromMinorUnits(Number(amount) || 0, region.currency),
                shippingDiscount: fromMinorUnits(Number(shippingDiscount) || 0, region.currency),
                codeId: codeId || undefined,
              };
            });

          const dbIds = entries
            .map((e) => e.id)
            .filter((id) => id && !id.startsWith("builtin:") && mongoose.Types.ObjectId.isValid(id));
          const campaignDocs = dbIds.length
            ? await Campaign.find({ _id: { $in: dbIds } }).select("title type conditions.customer").lean<any[]>()
            : [];
          const byId = new Map(campaignDocs.map((c: any) => [String(c._id), c]));

          const codeIds = entries.map((e) => e.codeId).filter((id): id is string => Boolean(id && mongoose.Types.ObjectId.isValid(id)));
          const codeDocs = codeIds.length
            ? await CampaignCode.find({ _id: { $in: codeIds } }).select("code").lean<any[]>()
            : [];
          const codeById = new Map(codeDocs.map((c: any) => [String(c._id), c.code]));

          const appliedCampaigns = entries.map((e) => {
            const isBuiltin = e.id.startsWith("builtin:");
            const doc = isBuiltin ? null : byId.get(e.id);
            return {
              campaign: isBuiltin ? undefined : e.id,
              builtin: isBuiltin ? e.id.slice("builtin:".length) : undefined,
              title: isBuiltin ? "Free shipping threshold" : doc?.title || "Campaign",
              type: isBuiltin ? "free_shipping" : doc?.type || "free_shipping",
              code: e.codeId ? codeById.get(e.codeId) : undefined,
              amount: e.amount,
              shippingDiscount: e.shippingDiscount,
            };
          });

          // Mark every redeemed code used — best-effort; a failure here
          // never blocks the order, it just means a usage count update
          // was missed (soft limits anyway, see docs/campaigns.md).
          for (const e of entries) {
            if (!e.codeId || !mongoose.Types.ObjectId.isValid(e.codeId)) continue;
            await redeemCode(CampaignCode, e.codeId, String(newOrder._id)).catch((err) =>
              console.error("[webhooks] Failed to mark code redeemed:", err)
            );
          }

          const tags: string[] = [];

          // Stripe's actual coupon discount should match what the metadata
          // claims (metadata is only a best-effort record — Stripe's own
          // total_details.amount_discount, already captured in
          // `discountAmount` above, is the source of truth). A mismatch
          // means the coupon didn't apply as expected and the order needs
          // a human to check it, not a silent under/over-discount.
          const metadataMerchDiscount = entries
            .filter((e) => !e.shippingDiscount || e.amount > 0) // shipping-only entries don't touch the coupon
            .reduce((sum, e) => sum + e.amount, 0);
          if (metadataMerchDiscount > 0 && discountAmount < metadataMerchDiscount - 0.01) {
            tags.push("campaign-review");
          }

          // The synthetic builtin threshold campaign is always customer:"all"
          // (see compile.ts), so only a real DB campaign can trigger this.
          const hadFirstOrderCampaign = campaignDocs.some((c: any) => c.conditions?.customer === "first_order");

          if (hadFirstOrderCampaign && newOrder.customerEmailKey) {
            const matchConditions: Record<string, unknown>[] = [];
            if (newOrder.phoneKey) matchConditions.push({ phoneKey: newOrder.phoneKey });
            if (newOrder.addressKey) matchConditions.push({ addressKey: newOrder.addressKey });

            if (matchConditions.length) {
              const suspect = await Order.exists({
                _id: { $ne: newOrder._id },
                customerEmailKey: { $ne: newOrder.customerEmailKey },
                $or: matchConditions,
              });
              if (suspect) tags.push("repeat-customer-suspect");
            }

            const metaEmailKey = String(session.metadata?.emailKey || "");
            if (metaEmailKey && metaEmailKey !== newOrder.customerEmailKey) {
              tags.push("campaign-review");
            }
          }

          if (appliedCampaigns.length || tags.length) {
            await Order.updateOne(
              { _id: newOrder._id },
              {
                ...(appliedCampaigns.length ? { $set: { appliedCampaigns, pricingMode: "server" } } : {}),
                ...(tags.length ? { $addToSet: { tags: { $each: tags } } } : {}),
              }
            );
          }
        } catch (campaignErr) {
          console.error("[webhooks] Failed to record campaign bookkeeping:", campaignErr);
        }
      }

      // Customer association (using email)
      if (customerInfo.email) {
        try {
          let customer = await Customer.findOne({ email: customerInfo.email });
          const orderTotal = fromMinorUnits(session.amount_total || 0, region.currency);

          if (customer) {
            if (!customer.orders) {
              customer.orders = [];
            }
            customer.orders.push(newOrder._id);
            // Update stats
            customer.totalOrders = (customer.totalOrders || 0) + 1;
            customer.totalSpent = (customer.totalSpent || 0) + orderTotal;

            // Update phone if missing
            if (!customer.phone && customerInfo.phone) {
              customer.phone = customerInfo.phone;
            }

            // Update address to the latest shipping address
            customer.address = {
              line1: shippingAddress.line1 !== "N/A" ? shippingAddress.line1 : customer.address?.line1,
              line2: shippingAddress.line2 || customer.address?.line2,
              city: shippingAddress.city !== "N/A" ? shippingAddress.city : customer.address?.city,
              state: shippingAddress.state !== "N/A" ? shippingAddress.state : customer.address?.state,
              postalCode: shippingAddress.postalCode !== "N/A" ? shippingAddress.postalCode : customer.address?.postalCode,
              country: shippingAddress.country !== "N/A" ? shippingAddress.country : customer.address?.country,
            };
          } else {
            customer = new Customer({
              ...customerInfo,
              orders: [newOrder._id],
              totalOrders: 1,
              totalSpent: orderTotal,
              address: {
                line1: shippingAddress.line1 !== "N/A" ? shippingAddress.line1 : "",
                line2: shippingAddress.line2 || "",
                city: shippingAddress.city !== "N/A" ? shippingAddress.city : "",
                state: shippingAddress.state !== "N/A" ? shippingAddress.state : "",
                postalCode: shippingAddress.postalCode !== "N/A" ? shippingAddress.postalCode : "",
                country: shippingAddress.country !== "N/A" ? shippingAddress.country : "",
              }
            });
          }
          await customer.save();
          console.log("Customer updated/created:", customer.email);
        } catch (custErr) {
          console.error("Failed to update/create customer:", custErr);
        }
      }

      // Send Emails (Confirmation to user, Alert to admin)
      try {
        console.log("Attempting to send order emails...");
        const { getOrderConfirmationTemplate, getAdminOrderAlertTemplate } = await import("@/lib/email-templates");
        const { sendMail } = await import("@/lib/mailer");
        const { createNotification } = await import("@/lib/notifications");

        // To Customer
        if (customerInfo.email) {
          await sendMail(ctx.tenant, customerInfo.email,
            `Order Confirmation #${newOrder._id.toString().slice(-6).toUpperCase()}`,
            getOrderConfirmationTemplate(newOrder, customerInfo, region)
          );
        }

        // To Admin
        const adminEmail = getTenantSecrets(ctx.tenant).smtpUser;
        if (adminEmail) {
          await sendMail(ctx.tenant, adminEmail,
            `🚀 New Order Received - ${ctx.tenant.branding?.displayName || ctx.tenant.name}`,
            getAdminOrderAlertTemplate(newOrder, customerInfo, region)
          );
        }
        console.log("Order emails sent successfully");

        await createNotification({
          tenantSlug: ctx.tenant.slug,
          type: "order.created",
          title: "New order received",
          message: `Order #${newOrder._id.toString().slice(-6).toUpperCase()} — ${region.currency} ${newOrder.totalAmount}`,
          link: `/orders/${newOrder._id}`,
          relatedId: String(newOrder._id),
          relatedType: "order",
          data: {
            orderNumber: newOrder._id.toString().slice(-6).toUpperCase(),
            amount: newOrder.totalAmount,
            customerEmail: customerInfo.email,
          },
        });
      } catch (emailErr) {
        console.error("Failed to send order emails:", emailErr);
      }
    }

    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as any;
      try {
        const { Subscription } = ctx.models;
        await Subscription.findOneAndUpdate(
          { stripeSubscriptionId: subscription.id },
          { status: "canceled", canceledAt: new Date() }
        );
        console.log("Stripe Webhook: subscription canceled", subscription.id);
      } catch (subErr) {
        console.error("Failed to mark subscription canceled:", subErr);
      }
    }

    return new NextResponse("Order processed", { status: 200 });
  } catch (err: any) {
    console.error("[webhooks_POST] Critical Error:", err);
    return new NextResponse(`Webhook error: ${err.message}`, { status: 500 });
  }
};

export const dynamic = "force-dynamic";
