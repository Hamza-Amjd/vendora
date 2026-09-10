import nodemailer from "nodemailer";

import type { TenantDoc } from "./platform/models";
import { getTenantSecrets, tenantStoreUrl } from "./platform/tenants";

/**
 * Mail transports are per-tenant, for the same reason Stripe clients are: a
 * shared transport would send every store's mail from one client's account.
 *
 * When a tenant has no SMTP configured the transport falls back to
 * `jsonTransport`, which logs instead of sending. That is the right behaviour
 * in development - dev secrets never inherit production values, so an
 * unconfigured dev store cannot mail real customers.
 */
type Transport = ReturnType<typeof nodemailer.createTransport>;

const transports = new Map<string, Transport>();

function transportFor(tenant: TenantDoc): { transport: Transport; from: string; live: boolean } {
  const { smtpHost, smtpPort, smtpUser, smtpPass } = getTenantSecrets(tenant);
  const port = smtpPort ? parseInt(smtpPort, 10) : undefined;
  const live = Boolean(smtpHost && port && smtpUser && smtpPass);

  const key = live ? `${tenant.slug}:${smtpHost}:${port}:${smtpUser}` : `${tenant.slug}:json`;

  let transport = transports.get(key);
  if (!transport) {
    transport = live
      ? nodemailer.createTransport({
          host: smtpHost,
          port,
          secure: port === 465,
          auth: { user: smtpUser, pass: smtpPass },
        })
      : nodemailer.createTransport({ jsonTransport: true });
    transports.set(key, transport);
  }

  const storeHost = (() => {
    try {
      return new URL(tenantStoreUrl(tenant)).host;
    } catch {
      return "example.com";
    }
  })();

  return { transport, from: smtpUser || `no-reply@${storeHost}`, live };
}

/** Replace store-specific placeholders emitted by the email templates. */
export function applyTenantPlaceholders(body: string | undefined, tenant: TenantDoc): string | undefined {
  if (!body) return body;
  const strip = (url: string) => (url.endsWith("/") ? url.slice(0, -1) : url);
  const storeUrl = strip(tenantStoreUrl(tenant));
  const adminUrl = strip(process.env.ADMIN_DASHBOARD_URL || "");
  const storeName = tenant.branding?.displayName || tenant.name || "Store";
  const storeSlogan = tenant.branding?.slogan || "";
  const primaryColor = tenant.branding?.primaryColor || "#0f172a";
  const headerTextColor = tenant.branding?.headerTextColor || "#ffffff";
  const isDarkText = headerTextColor.toLowerCase() === "#000000" || headerTextColor.toLowerCase() === "black";
  const logoUrl = tenant.branding?.logoUrl || "";

  const sloganColor = isDarkText ? "rgba(0, 0, 0, 0.75)" : "rgba(255, 255, 255, 0.85)";
  const sloganHtml = storeSlogan
    ? `<p style="color: ${sloganColor}; margin: 8px 0 0 0; font-size: 14px; letter-spacing: 0.5px;">${storeSlogan}</p>`
    : "";

  return body
    .split("{{STORE_URL}}").join(storeUrl)
    .split("{{ADMIN_URL}}").join(adminUrl)
    .split("{{STORE_NAME}}").join(storeName)
    .split("{{STORE_SLOGAN}}").join(storeSlogan)
    .split("{{STORE_SLOGAN_HTML}}").join(sloganHtml)
    .split("{{PRIMARY_COLOR}}").join(primaryColor)
    .split("{{HEADER_TEXT_COLOR}}").join(headerTextColor)
    .split("{{LOGO_URL}}").join(logoUrl);
}

const applyTenantUrls = applyTenantPlaceholders;

export async function sendMail(
  tenant: TenantDoc,
  to: string | string[],
  subject: string,
  html: string,
  text?: string
) {
  const { transport, from, live } = transportFor(tenant);

  const renderedHtml = applyTenantPlaceholders(html, tenant) as string;
  const renderedText = applyTenantPlaceholders(text, tenant);
  const renderedSubject = applyTenantPlaceholders(subject, tenant) as string;

  const senderName = tenant.branding?.displayName || tenant.name;
  const info = await transport.sendMail({
    from: senderName ? `"${senderName}" <${from}>` : from,
    to,
    subject: renderedSubject,
    html: renderedHtml,
    text: renderedText,
  } as never);

  if (!live) {
    console.log(`[mailer] ${tenant.slug}: SMTP not configured, message not sent -`, subject);
  }

  return info;
}

export function isMailConfigured(tenant: TenantDoc): boolean {
  const { smtpHost, smtpUser, smtpPass } = getTenantSecrets(tenant);
  return Boolean(smtpHost && smtpUser && smtpPass);
}

export default sendMail;
