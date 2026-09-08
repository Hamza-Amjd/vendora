/**
 * Which environment profile the process runs under.
 *
 * Defaults to development unless NODE_ENV says otherwise, so a machine with no
 * ENV set can never quietly reach production databases. `ENV` is honoured for
 * backwards compatibility with the original single-store setup.
 */
export function isDevelopment(): boolean {
  const explicit = (process.env.APP_ENV || process.env.ENV || "").toLowerCase();
  if (explicit) return explicit === "development" || explicit === "dev";
  return process.env.NODE_ENV !== "production";
}

export function environmentName(): "development" | "production" {
  return isDevelopment() ? "development" : "production";
}

/** Explicit, deliberate opt-in to using production databases from a dev run. */
export function allowsProductionDbInDev(): boolean {
  return process.env.ALLOW_PROD_DB_IN_DEV === "true";
}
