/**
 * Store-specific URLs are written as {{STORE_URL}} and {{ADMIN_URL}}
 * placeholders rather than read from the environment: one deployment now
 * serves every store, so there is no single correct value at module scope.
 * sendMail() substitutes them from the tenant it is given.
 */
import { itemsSubtotal, resolveShippingAmount } from "@/lib/orderTotals";
import { DEFAULT_REGION, formatMoney, formatStoreDate, type Region } from "@/lib/currency";

const moneyBreakdown = (order: any) => ({
  subtotal: itemsSubtotal(order.products || []),
  shipping: resolveShippingAmount(order),
});

/**
 * Amounts in email bodies follow the store's currency, not a hardcoded "$".
 * Callers pass the region from `getStoreConfig()`; the default keeps templates
 * usable from a script or a test without one.
 */
const formatterFor = (region: Region = DEFAULT_REGION) => ({
  money: (n: number) => formatMoney(n, region),
  date: (d: any) => formatStoreDate(d, region.locale),
});

export const getOrderConfirmationTemplate = (order: any, customer: any, region?: Region) => {
  const { money, date } = formatterFor(region);
  const { subtotal, shipping } = moneyBreakdown(order);
  const itemsHtml = order.products
    .map(
      (item: any) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #eee; width: 80px;">
        <img src="${item.image || 'https://via.placeholder.com/60'}" alt="${item.title}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 4px; border: 1px solid #eee;" />
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee;">
        <div style="font-weight: bold; color: {{PRIMARY_COLOR}};">${item.title || (item.isCustom ? item.customName : "Product")}</div>
        ${item.size && item.size !== "N/A" ? `<div style="font-size: 12px; color: #666;">Size: ${item.size}</div>` : ""}
        ${item.color && item.color !== "N/A" ? `<div style="font-size: 12px; color: #666;">Color: ${item.color}</div>` : ""}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right; font-weight: bold;">${money((item.price || 0))}</td>
    </tr>
  `
    )
    .join("");

  return `
    <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6;">
      <div style="background-color: {{PRIMARY_COLOR}}; padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="color: {{HEADER_TEXT_COLOR}}; margin: 0; font-size: 28px; letter-spacing: 2px; text-transform: uppercase;">{{STORE_NAME}}</h1>
        {{STORE_SLOGAN_HTML}}
              </div>
      <div style="padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 8px 8px; background-color: #fff;">
        <h2 style="color: {{PRIMARY_COLOR}}; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 0;">Order Confirmation</h2>
        <p>Hi <strong>${customer.name}</strong>,</p>
        <p>Thank you for choosing {{STORE_NAME}}! We've received your payment and are now preparing your items with the utmost care.</p>
        
        <div style="background-color: #f8fafc; padding: 20px; margin: 25px 0; border-radius: 8px; border: 1px solid #e2e8f0;">
          <table style="width: 100%;">
            <tr>
              <td><span style="color: #888; font-size: 12px; text-transform: uppercase;">Order Number</span><br/><strong>#${order._id.toString().slice(-6).toUpperCase()}</strong></td>
              <td style="text-align: right;"><span style="color: #888; font-size: 12px; text-transform: uppercase;">Order Date</span><br/><strong>${date(order.createdAt)}</strong></td>
            </tr>
          </table>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
          <thead>
            <tr style="background-color: #f8fafc; border-bottom: 2px solid #e2e8f0;">
              <th colspan="2" style="padding: 12px; text-align: left; color: {{PRIMARY_COLOR}}; font-size: 14px;">Item</th>
              <th style="padding: 12px; text-align: center; color: {{PRIMARY_COLOR}}; font-size: 14px;">Qty</th>
              <th style="padding: 12px; text-align: right; color: {{PRIMARY_COLOR}}; font-size: 14px;">Price</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="padding: 10px 12px; text-align: right; color: #666; font-size: 14px;">Subtotal</td>
              <td style="padding: 10px 12px; text-align: right; font-weight: bold;">${money(subtotal)}</td>
            </tr>
            ${shipping > 0 ? `
            <tr>
              <td colspan="3" style="padding: 5px 12px; text-align: right; color: #666; font-size: 14px;">Shipping</td>
              <td style="padding: 5px 12px; text-align: right; font-weight: bold;">${money(shipping)}</td>
            </tr>
            ` : ""}
            ${order.taxAmount > 0 ? `
            <tr>
              <td colspan="3" style="padding: 5px 12px; text-align: right; color: #666; font-size: 14px;">Tax</td>
              <td style="padding: 5px 12px; text-align: right; font-weight: bold;">${money(order.taxAmount)}</td>
            </tr>
            ` : ""}
            ${order.discountAmount > 0 ? `
            <tr>
              <td colspan="3" style="padding: 5px 12px; text-align: right; color: #2E7D32; font-size: 14px;">Discount</td>
              <td style="padding: 5px 12px; text-align: right; font-weight: bold; color: #2E7D32;">- ${money(order.discountAmount)}</td>
            </tr>
            ` : ""}
            <tr>
              <td colspan="3" style="padding: 15px 12px; text-align: right; font-weight: bold; font-size: 16px;">Total Paid</td>
              <td style="padding: 15px 12px; text-align: right; font-weight: bold; color: {{PRIMARY_COLOR}}; font-size: 20px;">${money(order.totalAmount)}</td>
            </tr>
          </tfoot>
        </table>

        <div style="margin-top: 30px; background-color: #f8fafc; padding: 20px; border-radius: 8px;">
          <h3 style="color: {{PRIMARY_COLOR}}; margin-top: 0; font-size: 16px;">Shipping Address</h3>
          <p style="color: #666; font-size: 14px; margin-bottom: 0;">
            <strong>${order.shippingAddress.name}</strong><br/>
            ${order.shippingAddress.line1}<br/>
            ${order.shippingAddress.line2 ? order.shippingAddress.line2 + "<br/>" : ""}
            ${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.postalCode}<br/>
            ${order.shippingAddress.country}
          </p>
        </div>

        <div style="margin-top: 40px; padding-top: 30px; border-top: 1px solid #eee; text-align: center;">
          <p style="font-size: 14px; color: #888;">
            Have questions? Just reply to this email or visit our <a href="{{STORE_URL}}/contact" style="color: {{PRIMARY_COLOR}}; text-decoration: underline;">Contact Page</a>.
          </p>
          <div style="margin-top: 20px;">
            <a href="{{STORE_URL}}" style="display: inline-block; background-color: {{PRIMARY_COLOR}}; color: #ffffff; padding: 12px 25px; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 14px;">Continue Shopping</a>
          </div>
        </div>
      </div>
      <div style="padding: 20px; text-align: center; font-size: 12px; color: #AAA;">
        &copy; ${new Date().getFullYear()} {{STORE_NAME}} All rights reserved.
      </div>
    </div>
  `;
};

export const getAdminOrderAlertTemplate = (order: any, customer: any, region?: Region) => {
  const { money } = formatterFor(region);
  return `
    <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden;">
      <div style="background-color: {{PRIMARY_COLOR}}; padding: 20px; text-align: center;">
        <h2 style="color: #ffffff; margin: 0;">🚀 New Order Received</h2>
      </div>
      <div style="padding: 25px;">
        <p style="font-size: 16px;">A new order has been successfully placed on the store.</p>
        <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 5px 0;"><strong>Order ID:</strong> #${order._id.toString().toUpperCase()}</p>
          <p style="margin: 5px 0;"><strong>Customer:</strong> ${customer.name} (${customer.email})</p>
          <p style="margin: 5px 0;"><strong>Total Amount:</strong> ${money(order.totalAmount)}</p>
        </div>
        <div style="text-align: center; margin-top: 30px;">
          <a href="{{ADMIN_URL}}/orders/${order._id}" style="background-color: {{PRIMARY_COLOR}}; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">View Order in Dashboard</a>
        </div>
      </div>
    </div>
  `;
};

export const getManualOrderPlacedTemplate = (order: any, instructions: string, orderLink?: string, region?: Region) => {
  const { money } = formatterFor(region);
  const itemsHtml = (order.products || [])
    .map(
      (item: any) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #eee;">
        <div style="font-weight: bold; color: {{PRIMARY_COLOR}};">${item.title || "Product"}</div>
        ${item.size && item.size !== "N/A" ? `<div style="font-size: 12px; color: #666;">Size: ${item.size}</div>` : ""}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right; font-weight: bold;">${money((item.price || 0))}</td>
    </tr>
  `
    )
    .join("");

  const instructionsHtml = instructions
    ? `<div style="background-color: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 16px; margin: 20px 0; white-space: pre-wrap; font-size: 14px; color: #78350F;">${instructions}</div>`
    : `<p style="font-size: 14px; color: #666;">We'll follow up shortly with payment details.</p>`;

  return `
    <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6;">
      <div style="background-color: {{PRIMARY_COLOR}}; padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="color: {{HEADER_TEXT_COLOR}}; margin: 0; font-size: 28px; letter-spacing: 2px; text-transform: uppercase;">{{STORE_NAME}}</h1>
        {{STORE_SLOGAN_HTML}}
              </div>
      <div style="padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 8px 8px; background-color: #fff;">
        <h2 style="color: #B45309; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 0;">Order Received — Action Needed</h2>
        <p>Hi <strong>${order.shippingAddress?.name || "there"}</strong>,</p>
        <p>We've received your order. It isn't confirmed yet — please send your payment using the details below, then we'll verify it and get your order moving.</p>

        <div style="background-color: #f8fafc; padding: 20px; margin: 25px 0; border-radius: 8px; border: 1px solid #e2e8f0;">
          <span style="color: #888; font-size: 12px; text-transform: uppercase;">Order Number</span><br/>
          <strong>#${order._id.toString().slice(-6).toUpperCase()}</strong>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <thead>
            <tr style="background-color: #f8fafc; border-bottom: 2px solid #e2e8f0;">
              <th style="padding: 12px; text-align: left; color: {{PRIMARY_COLOR}}; font-size: 14px;">Item</th>
              <th style="padding: 12px; text-align: center; color: {{PRIMARY_COLOR}}; font-size: 14px;">Qty</th>
              <th style="padding: 12px; text-align: right; color: {{PRIMARY_COLOR}}; font-size: 14px;">Price</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
          <tfoot>
            <tr>
              <td colspan="2" style="padding: 15px 12px; text-align: right; font-weight: bold; font-size: 16px;">Amount Due</td>
              <td style="padding: 15px 12px; text-align: right; font-weight: bold; color: {{PRIMARY_COLOR}}; font-size: 20px;">${money((order.totalAmount || 0))}</td>
            </tr>
          </tfoot>
        </table>

        <h3 style="color: {{PRIMARY_COLOR}}; margin-bottom: 8px;">Payment details</h3>
        ${instructionsHtml}

        ${orderLink ? `
        <div style="text-align: center; margin-top: 30px;">
          <a href="${orderLink}" style="background-color: {{PRIMARY_COLOR}}; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">View Order &amp; Upload Payment Proof</a>
        </div>
        <p style="text-align: center; font-size: 12px; color: #999; margin-top: 12px;">Keep this email — it's your link back to check your order status and upload proof of payment.</p>
        ` : ""}
      </div>
    </div>
  `;
};

export const getManualSubscriptionPlacedTemplate = (subscription: any, instructions: string, statusLink?: string, region?: Region) => {
  const { money } = formatterFor(region);
  const instructionsHtml = instructions
    ? `<div style="background-color: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 16px; margin: 20px 0; white-space: pre-wrap; font-size: 14px; color: #78350F;">${instructions}</div>`
    : `<p style="font-size: 14px; color: #666;">We'll follow up shortly with payment details.</p>`;

  return `
    <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6;">
      <div style="background-color: {{PRIMARY_COLOR}}; padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="color: {{HEADER_TEXT_COLOR}}; margin: 0; font-size: 28px; letter-spacing: 2px; text-transform: uppercase;">{{STORE_NAME}}</h1>
        {{STORE_SLOGAN_HTML}}
              </div>
      <div style="padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 8px 8px; background-color: #fff;">
        <h2 style="color: #B45309; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 0;">Membership Received — Action Needed</h2>
        <p>Hi <strong>${subscription.customerName || subscription.shippingAddress?.name || "there"}</strong>,</p>
        <p>We've received your ${subscription.planName || "Pantry Club"} membership request. It isn't active yet — please send your first payment using the details below, then we'll verify it and confirm your membership. You'll pay this way each cycle going forward; we'll be in touch about renewals directly.</p>

        <div style="background-color: #f8fafc; padding: 20px; margin: 25px 0; border-radius: 8px; border: 1px solid #e2e8f0;">
          <table style="width: 100%;">
            <tr>
              <td><span style="color: #888; font-size: 12px; text-transform: uppercase;">Plan</span><br/><strong>${subscription.planName || "Pantry Club"}</strong></td>
              <td style="text-align: right;"><span style="color: #888; font-size: 12px; text-transform: uppercase;">Amount Due</span><br/><strong style="color: {{PRIMARY_COLOR}}; font-size: 18px;">${money((subscription.planPrice || 0))}</strong></td>
            </tr>
          </table>
        </div>

        <h3 style="color: {{PRIMARY_COLOR}}; margin-bottom: 8px;">Payment details</h3>
        ${instructionsHtml}

        ${statusLink ? `
        <div style="text-align: center; margin-top: 30px;">
          <a href="${statusLink}" style="background-color: {{PRIMARY_COLOR}}; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">View Membership &amp; Upload Payment Proof</a>
        </div>
        <p style="text-align: center; font-size: 12px; color: #999; margin-top: 12px;">Keep this email — it's your link back to check your membership status and upload proof of payment.</p>
        ` : ""}
      </div>
    </div>
  `;
};

export const getPaymentProofUploadedTemplate = (order: any, region?: Region) => {
  const { money } = formatterFor(region);
  return `
    <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #B45309; padding: 20px; text-align: center;">
        <h2 style="color: #FEF3C7; margin: 0;">💳 Payment Proof Uploaded</h2>
      </div>
      <div style="padding: 25px;">
        <p style="font-size: 16px;">A customer uploaded proof of payment for a manual (e-transfer/bank) order. Please verify it and mark the order Paid once confirmed.</p>
        <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 5px 0;"><strong>Order ID:</strong> #${order._id.toString().slice(-6).toUpperCase()}</p>
          <p style="margin: 5px 0;"><strong>Customer:</strong> ${order.customerEmail || "N/A"}</p>
          <p style="margin: 5px 0;"><strong>Amount Due:</strong> ${money((order.totalAmount || 0))}</p>
        </div>
        <div style="text-align: center; margin: 20px 0;">
          <a href="${order.paymentProofUrl}" style="display: inline-block;">
            <img src="${order.paymentProofUrl}" alt="Payment proof" style="max-width: 100%; max-height: 320px; border-radius: 8px; border: 1px solid #eee;" />
          </a>
        </div>
        <div style="text-align: center; margin-top: 30px;">
          <a href="{{ADMIN_URL}}/orders/${order._id}" style="background-color: {{PRIMARY_COLOR}}; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">Review Order</a>
        </div>
      </div>
    </div>
  `;
};

export const getOrderUpdateTemplate = (order: any, status: string, trackingInfo?: any, reason?: string, region?: Region) => {
  const { money } = formatterFor(region);
  const { subtotal, shipping } = moneyBreakdown(order);
  let statusMessage = "";
  let icon = "📦";
  let color = "{{PRIMARY_COLOR}}";

  switch (status) {
    case "Processing":
      statusMessage = "Your order is now being processed. We're getting everything ready for shipment!";
      icon = "⚙️";
      break;
    case "Shipped":
      statusMessage = "Good news! Your order has been shipped and is on its way to you.";
      icon = "🚚";
      break;
    case "Delivered":
      statusMessage = "Your order has been delivered. We hope you enjoy your {{STORE_NAME}} products!";
      icon = "🎉";
      color = "#2E7D32";
      break;
    case "Cancelled":
      statusMessage = "Your order has been cancelled.";
      icon = "❌";
      color = "#C62828";
      break;
    case "Returned":
      statusMessage = "We've received your returned item(s) and are processing it.";
      icon = "↩️";
      break;
    default:
      statusMessage = `Your order status has been updated to ${status}.`;
      icon = "📦";
  }

  const itemsHtml = order.products
    .map(
      (item: any) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #eee; width: 60px;">
        <img src="${item.image || 'https://via.placeholder.com/40'}" alt="${item.title}" style="width: 40px; height: 40px; object-fit: cover; border-radius: 4px; border: 1px solid #eee;" />
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee;">
        <div style="font-weight: bold; color: {{PRIMARY_COLOR}}; font-size: 14px;">${item.title || (item.product?.title ? item.product.title : "Product")}</div>
        ${item.size && item.size !== "N/A" ? `<div style="font-size: 11px; color: #888;">Size: ${item.size}</div>` : ""}
      </td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center; font-size: 14px;">${item.quantity}</td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right; font-weight: bold; font-size: 14px;">${money((item.price || 0))}</td>
    </tr>
  `
    )
    .join("");

  return `
    <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6;">
      <div style="background-color: ${color}; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; letter-spacing: 1px; text-transform: uppercase;">{{STORE_NAME}}</h1>
        {{STORE_SLOGAN_HTML}}
      </div>
      <div style="padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 8px 8px; background-color: #fff;">
        <div style="text-align: center; margin-bottom: 25px;">
          <div style="font-size: 48px; margin-bottom: 10px;">${icon}</div>
          <h2 style="color: ${color}; margin: 0; font-size: 22px;">Order ${status}</h2>
        </div>
        
        <p>Hi <strong>${order.shippingAddress?.name || "Customer"}</strong>,</p>
        <p style="font-size: 16px;">${statusMessage}</p>
        
        ${reason ? `
        <div style="background-color: #FFF8F1; padding: 20px; margin: 25px 0; border-radius: 8px; border-left: 4px solid #F57C00;">
          <p style="margin: 0; font-weight: bold; color: #E65100; font-size: 14px; text-transform: uppercase;">Note from {{STORE_NAME}}:</p>
          <p style="margin: 10px 0 0 0; color: {{PRIMARY_COLOR}};">${reason}</p>
        </div>
        ` : ""}

        <div style="margin-top: 30px; text-align: left;">
          <h3 style="border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; color: {{PRIMARY_COLOR}}; font-size: 16px;">Order Summary</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background-color: #f8fafc;">
                <th colspan="2" style="padding: 10px; text-align: left; color: #888; font-size: 12px; text-transform: uppercase;">Item</th>
                <th style="padding: 10px; text-align: center; color: #888; font-size: 12px; text-transform: uppercase;">Qty</th>
                <th style="padding: 10px; text-align: right; color: #888; font-size: 12px; text-transform: uppercase;">Price</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3" style="padding: 10px 12px; text-align: right; color: #666; font-size: 14px;">Subtotal</td>
                <td style="padding: 10px 12px; text-align: right; font-weight: bold;">${money(subtotal)}</td>
              </tr>
              ${shipping > 0 ? `
              <tr>
                <td colspan="3" style="padding: 5px 12px; text-align: right; color: #666; font-size: 14px;">Shipping</td>
                <td style="padding: 5px 12px; text-align: right; font-weight: bold;">${money(shipping)}</td>
              </tr>
              ` : ""}
              <tr>
                <td colspan="3" style="padding: 15px 12px; text-align: right; font-weight: bold;">Order Total</td>
                <td style="padding: 15px 12px; text-align: right; font-weight: bold; color: {{PRIMARY_COLOR}}; font-size: 18px;">${money((order.totalAmount || 0))}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        ${status === "Shipped" && trackingInfo?.trackingNumber ? `
            <div style="background-color: #f8fafc; padding: 25px; margin: 25px 0; border-radius: 8px; border: 1px solid #e2e8f0; text-align: left;">
                <p style="margin: 0; font-weight: bold; color: {{PRIMARY_COLOR}}; text-transform: uppercase; font-size: 14px;">Tracking Information</p>
                <div style="margin-top: 15px; font-size: 14px;">
                  <p style="margin: 5px 0;"><strong>Carrier:</strong> ${trackingInfo.carrier}</p>
                  <p style="margin: 5px 0;"><strong>Tracking #:</strong> <span style="font-family: monospace; font-size: 16px;">${trackingInfo.trackingNumber}</span></p>
                </div>
                ${trackingInfo.trackingUrl ? `<div style="margin-top: 20px;"><a href="${trackingInfo.trackingUrl}" style="background-color: {{PRIMARY_COLOR}}; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 14px; display: inline-block;">Track Shipment</a></div>` : ""}
            </div>
        ` : ""}

        <div style="margin-top: 40px; padding-top: 25px; border-top: 1px solid #eee; text-align: center;">
            <p style="font-size: 12px; color: #888;">Order Reference: #${order._id ? order._id.toString().toUpperCase() : "N/A"}</p>
        </div>
      </div>
      <div style="padding: 20px; text-align: center; font-size: 12px; color: #AAA;">
        &copy; ${new Date().getFullYear()} {{STORE_NAME}} All rights reserved.
      </div>
    </div>
    `;
};

export const getWholesaleConfirmationTemplate = (request: any, region?: Region) => {
  const { money } = formatterFor(region);
  const productsHtml = (request.products || [])
    .map(
      (p: any) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #eee;">${p.productName || "Product"}</td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">${p.quantity}</td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${money((p.unitPrice || 0))}</td>
      <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right; font-weight: bold;">${money((p.totalPrice || 0))}</td>
    </tr>
  `
    )
    .join("");
  const requestIdShort = request._id
    ? request._id.toString().slice(-6).toUpperCase()
    : "N/A";
  return `
    <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6;">
      <div style="background-color: {{PRIMARY_COLOR}}; padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="color: {{HEADER_TEXT_COLOR}}; margin: 0; font-size: 28px; letter-spacing: 2px; text-transform: uppercase;">{{STORE_NAME}}</h1>
        {{STORE_SLOGAN_HTML}}
              </div>
      <div style="padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 8px 8px; background-color: #fff;">
        <h2 style="color: {{PRIMARY_COLOR}}; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 0;">Wholesale Request Received</h2>
        <p>Hi <strong>${request.contactName || "there"}</strong>,</p>
        <p>Thank you for your wholesale request. We've received it and will review it shortly. You'll receive an email update when your request is reviewed, approved, or completed.</p>
        <div style="background-color: #f8fafc; padding: 20px; margin: 25px 0; border-radius: 8px; border: 1px solid #e2e8f0;">
          <table style="width: 100%;">
            <tr>
              <td><span style="color: #888; font-size: 12px; text-transform: uppercase;">Request ID</span><br/><strong>#${requestIdShort}</strong></td>
              <td style="text-align: right;"><span style="color: #888; font-size: 12px; text-transform: uppercase;">Order Total</span><br/><strong>${money((request.orderTotal || 0))}</strong></td>
            </tr>
          </table>
          <p style="margin: 12px 0 0 0; font-size: 12px; color: #666;">Full ID for tracking: <span style="font-family: monospace; font-size: 11px; word-break: break-all;">${request._id ? request._id.toString() : "N/A"}</span></p>
        </div>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
          <thead>
            <tr style="background-color: #f8fafc; border-bottom: 2px solid #e2e8f0;">
              <th style="padding: 12px; text-align: left; color: {{PRIMARY_COLOR}}; font-size: 14px;">Item</th>
              <th style="padding: 12px; text-align: center; color: {{PRIMARY_COLOR}}; font-size: 14px;">Qty</th>
              <th style="padding: 12px; text-align: right; color: {{PRIMARY_COLOR}}; font-size: 14px;">Unit</th>
              <th style="padding: 12px; text-align: right; color: {{PRIMARY_COLOR}}; font-size: 14px;">Total</th>
            </tr>
          </thead>
          <tbody>${productsHtml}</tbody>
        </table>
        <div style="margin-top: 40px; padding-top: 30px; border-top: 1px solid #eee; text-align: center;">
          <p style="font-size: 14px; color: #888;">Questions? Visit our <a href="{{STORE_URL}}/contact" style="color: {{PRIMARY_COLOR}}; text-decoration: underline;">Contact Page</a> or reply to this email.</p>
        </div>
      </div>
      <div style="padding: 20px; text-align: center; font-size: 12px; color: #AAA;">&copy; ${new Date().getFullYear()} {{STORE_NAME}} All rights reserved.</div>
    </div>
  `;
};

export const getCouponSentTemplate = (customerName: string, code: string) => {
  const storeUrl = "{{STORE_URL}}";
  return `
    <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6;">
      <div style="background-color: {{PRIMARY_COLOR}}; padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="color: {{HEADER_TEXT_COLOR}}; margin: 0; font-size: 28px; letter-spacing: 2px; text-transform: uppercase;">{{STORE_NAME}}</h1>
        {{STORE_SLOGAN_HTML}}
              </div>
      <div style="padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 8px 8px; background-color: #fff;">
        <h2 style="color: {{PRIMARY_COLOR}}; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 0;">A Gift Just for You</h2>
        <p>Hi <strong>${customerName}</strong>,</p>
        <p>Thank you for being a valued customer. We've attached a special promotion code you can use on your next order.</p>
        <div style="background-color: #f8fafc; padding: 24px; margin: 25px 0; border-radius: 8px; border: 2px dashed #cbd5e1; text-align: center;">
          <p style="margin: 0 0 8px 0; font-size: 12px; color: #888; text-transform: uppercase;">Your promo code</p>
          <p style="margin: 0; font-size: 24px; font-weight: bold; color: {{PRIMARY_COLOR}}; letter-spacing: 2px;">${code}</p>
        </div>
        <p style="font-size: 14px; color: #666;">Enter this code at checkout to apply your discount. We look forward to serving you again.</p>
        <div style="margin-top: 30px; text-align: center;">
          <a href="${storeUrl}" style="display: inline-block; background-color: {{PRIMARY_COLOR}}; color: #ffffff; padding: 12px 25px; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 14px;">Shop Now</a>
        </div>
      </div>
      <div style="padding: 20px; text-align: center; font-size: 12px; color: #AAA;">
        &copy; ${new Date().getFullYear()} {{STORE_NAME}} All rights reserved.
      </div>
    </div>
  `;
};

export const getWholesaleStatusUpdateTemplate = (
  request: any,
  newStatus: string,
  adminNotes?: string,
  region?: Region
) => {
  const { money } = formatterFor(region);
  let statusMessage = "";
  let icon = "📦";
  let color = "{{PRIMARY_COLOR}}";

  switch (newStatus) {
    case "reviewed":
      statusMessage =
        "We've reviewed your wholesale request and are processing it. We'll be in touch with next steps soon.";
      icon = "👀";
      break;
    case "approved":
      statusMessage =
        "Your wholesale request has been approved. We'll contact you to finalize delivery and payment details.";
      icon = "✅";
      color = "#2E7D32";
      break;
    case "rejected":
      statusMessage =
        "Unfortunately we cannot fulfill your request at this time.";
      icon = "❌";
      color = "#C62828";
      break;
    case "completed":
      statusMessage =
        "Your wholesale order is complete. Thank you for your business!";
      icon = "🎉";
      color = "#2E7D32";
      break;
    default:
      statusMessage = `Your wholesale request status has been updated to ${newStatus}.`;
  }

  const productsHtml = (request.products || [])
    .map(
      (p: any) => `
    <tr>
      <td style="padding: 10px 12px; border-bottom: 1px solid #eee;">${p.productName || "Product"}</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #eee; text-align: center;">${p.quantity}</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #eee; text-align: right;">${money((p.unitPrice || 0))}</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #eee; text-align: right; font-weight: bold;">${money((p.totalPrice || 0))}</td>
    </tr>
  `
    )
    .join("");

  const requestIdShort = request._id
    ? request._id.toString().slice(-6).toUpperCase()
    : "N/A";

  return `
    <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333; line-height: 1.6;">
      <div style="background-color: ${color}; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; letter-spacing: 1px; text-transform: uppercase;">{{STORE_NAME}}</h1>
        {{STORE_SLOGAN_HTML}}
              </div>
      <div style="padding: 30px; border: 1px solid #eee; border-top: none; border-radius: 0 0 8px 8px; background-color: #fff;">
        <div style="text-align: center; margin-bottom: 25px;">
          <div style="font-size: 48px; margin-bottom: 10px;">${icon}</div>
          <h2 style="color: ${color}; margin: 0; font-size: 22px;">Wholesale Request – ${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)}</h2>
        </div>
        <p>Hi <strong>${request.contactName || "there"}</strong>,</p>
        <p style="font-size: 16px;">${statusMessage}</p>
        ${adminNotes ? `
        <div style="background-color: #FFF8F1; padding: 20px; margin: 25px 0; border-radius: 8px; border-left: 4px solid #F57C00;">
          <p style="margin: 0; font-weight: bold; color: #E65100; font-size: 14px; text-transform: uppercase;">Note from {{STORE_NAME}}:</p>
          <p style="margin: 10px 0 0 0; color: {{PRIMARY_COLOR}};">${adminNotes}</p>
        </div>
        ` : ""}
        <div style="background-color: #f8fafc; padding: 20px; margin: 25px 0; border-radius: 8px; border: 1px solid #e2e8f0;">
          <table style="width: 100%;">
            <tr>
              <td><span style="color: #888; font-size: 12px; text-transform: uppercase;">Request ID</span><br/><strong>#${requestIdShort}</strong></td>
              <td style="text-align: right;"><span style="color: #888; font-size: 12px; text-transform: uppercase;">Order Total</span><br/><strong>${money((request.orderTotal || 0))}</strong></td>
            </tr>
          </table>
        </div>
        <div style="margin-top: 25px;">
          <h3 style="border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; color: {{PRIMARY_COLOR}}; font-size: 16px;">Products</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background-color: #f8fafc;">
                <th style="padding: 10px; text-align: left; color: #888; font-size: 12px; text-transform: uppercase;">Item</th>
                <th style="padding: 10px; text-align: center; color: #888; font-size: 12px; text-transform: uppercase;">Qty</th>
                <th style="padding: 10px; text-align: right; color: #888; font-size: 12px; text-transform: uppercase;">Unit</th>
                <th style="padding: 10px; text-align: right; color: #888; font-size: 12px; text-transform: uppercase;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${productsHtml}
            </tbody>
          </table>
        </div>
        <div style="margin-top: 40px; padding-top: 25px; border-top: 1px solid #eee; text-align: center;">
          <p style="font-size: 14px; color: #888;">Questions? Reply to this email or visit our <a href="{{STORE_URL}}/contact" style="color: {{PRIMARY_COLOR}}; text-decoration: underline;">Contact Page</a>.</p>
        </div>
      </div>
      <div style="padding: 20px; text-align: center; font-size: 12px; color: #AAA;">
        &copy; ${new Date().getFullYear()} {{STORE_NAME}} All rights reserved.
      </div>
    </div>
  `;
};
