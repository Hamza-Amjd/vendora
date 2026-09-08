import Stripe from "stripe";

import type { TenantDoc } from "./platform/models";
import { getTenantSecrets } from "./platform/tenants";

/**
 * Stripe clients are per-tenant.
 *
 * A module-level singleton would mean whichever store warmed the instance first
 * owns every subsequent charge - so each tenant gets its own client, cached by
 * the key it was built from.
 */
const clients = new Map<string, Stripe>();

export class StripeNotConfiguredError extends Error {
  constructor(slug: string) {
    super(`Stripe is not configured for store "${slug}"`);
    this.name = "StripeNotConfiguredError";
  }
}

export function getStripe(tenant: TenantDoc): Stripe {
  const { stripeSecretKey } = getTenantSecrets(tenant);
  if (!stripeSecretKey) throw new StripeNotConfiguredError(tenant.slug);

  const cached = clients.get(stripeSecretKey);
  if (cached) return cached;

  const client = new Stripe(stripeSecretKey, {
    apiVersion: "2023-10-16",
    typescript: true,
  });
  clients.set(stripeSecretKey, client);
  return client;
}

/** Null instead of throwing, for callers that can degrade gracefully. */
export function tryGetStripe(tenant: TenantDoc): Stripe | null {
  try {
    return getStripe(tenant);
  } catch {
    return null;
  }
}

export function isStripeConfigured(tenant: TenantDoc): boolean {
  return Boolean(getTenantSecrets(tenant).stripeSecretKey);
}
