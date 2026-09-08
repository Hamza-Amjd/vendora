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
function applyTenantUrls(body: string | undefined, tenant: TenantDoc): string | undefined {
  if (!body) return body;
  const strip = (url: string) => (url.endsWith("/") ? url.slice(0, -1) : url);
  const storeUrl = strip(tenantStoreUrl(tenant));
  const adminUrl = strip(process.env.ADMIN_DASHBOARD_URL || "");
  return body.split("{{STORE_URL}}").join(storeUrl).split("{{ADMIN_URL}}").join(adminUrl);
}

export async function sendMail(
  tenant: TenantDoc,
  to: string | string[],
  subject: string,
  html: string,
  text?: string
) {
  const { transport, from, live } = transportFor(tenant);

  const renderedHtml = applyTenantUrls(html, tenant) as string;
  const renderedText = applyTenantUrls(text, tenant);

  const info = await transport.sendMail({
    from: tenant.name ? `"${tenant.name}" <${from}>` : from,
    to,
    subject,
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
