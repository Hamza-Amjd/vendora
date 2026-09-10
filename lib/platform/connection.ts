import mongoose from "mongoose";

import { isDevelopment } from "./env";

/**
 * One MongoClient for the whole platform.
 *
 * Every route is now tenant-aware and goes through `useDb()`, which shares this
 * connection pool rather than opening a second one - nothing reads the default
 * database any more. LEGACY_DB_NAME only names the connection's default db; it
 * would matter again if a model were imported by its default export instead of
 * through `tenantModels()`, which is why those default exports should stay
 * unused.
 */
const LEGACY_DB_NAME =
  process.env.LEGACY_DB_NAME ||
  (isDevelopment() ? "khati-ghee-admin-dev" : "khati-ghee-admin");

let pending: Promise<typeof mongoose> | null = null;

export async function baseConnection(): Promise<mongoose.Connection> {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  if (!pending) {
    const url = process.env.MONGODB_URL;
    if (!url) throw new Error("MONGODB_URL is not configured");

    mongoose.set("strictQuery", true);

    pending = mongoose
      .connect(url, {
        dbName: LEGACY_DB_NAME,
        maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE || 10),
        serverSelectionTimeoutMS: 10_000,
      })
      .catch((err) => {
        // Let the next request retry instead of caching a rejected promise.
        pending = null;
        throw err;
      });
  }

  await pending;
  return mongoose.connection;
}

/** Resolve a named database over the shared connection pool. */
export async function useDatabase(dbName: string): Promise<mongoose.Connection> {
  const conn = await baseConnection();
  return conn.useDb(dbName, { useCache: true });
}
