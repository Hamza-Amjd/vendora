import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import { getSessionFromRequest, unauthorizedJson } from "@/lib/admin-auth";
import { environmentName, allowsProductionDbInDev } from "@/lib/platform/env";
import { ALL_TENANTS, PLATFORM_DB_NAME } from "@/lib/platform/models";
import { getTenantBySlug, getTenantSecrets, tenantDbName } from "@/lib/platform/tenants";
import { STORE_COOKIE } from "@/lib/tenant-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Answers "which environment and which database am I actually talking to?".
 *
 * Reports only whether a secret is configured, never its value. Requires a
 * signed-in session - it describes internal wiring.
 */
export async function GET(request: NextRequest) {
  const session = getSessionFromRequest(request);
  if (!session) return unauthorizedJson();

  const slug =
    session.tid === ALL_TENANTS
      ? request.cookies.get(STORE_COOKIE)?.value || ""
      : session.tid;

  const tenant = slug ? await getTenantBySlug(slug) : null;

  const readyState = ["disconnected", "connected", "connecting", "disconnecting"][
    mongoose.connection.readyState
  ] ?? "unknown";

  const body: Record<string, unknown> = {
    environment: environmentName(),
    productionDbOverrideInDev: allowsProductionDbInDev(),
    platformDb: PLATFORM_DB_NAME,
    legacyDbFallback: process.env.LEGACY_DB_NAME || null,
    mongo: { readyState },
    signedInAs: session.sub,
    role: session.role,
  };

  if (tenant) {
    const secrets = getTenantSecrets(tenant);
    body.tenant = {
      slug: tenant.slug,
      name: tenant.name,
      // The database this session actually reads and writes right now.
      resolvedDb: tenantDbName(tenant),
      productionDb: tenant.dbName,
      configured: {
        stripe: Boolean(secrets.stripeSecretKey),
        smtp: Boolean(secrets.smtpHost && secrets.smtpUser),
        cloudinary: Boolean(tenant.cloudinary?.cloudName),
      },
    };
  } else {
    body.tenant = null;
  }

  return NextResponse.json(body, { status: 200 });
}
