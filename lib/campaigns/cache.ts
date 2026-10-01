/**
 * Per-tenant, per-currency TTL cache of compiled campaigns — same shape as
 * the store-config cache (lib/store-config.ts). Checkout and manual orders
 * always pass `fresh: true` and never read stale data; only the
 * display/quote paths tolerate a few seconds of staleness in exchange for
 * not hitting Mongo on every request. A currency change gets a fresh
 * compile because the cache key includes it.
 */
import type { TenantModels } from "@/lib/tenant-db";
import { compileCampaign, type RawCampaignDoc } from "./compile";
import type { CompiledCampaign } from "./types";

const CACHE_TTL_MS = Number(process.env.CAMPAIGN_CACHE_TTL_MS || 30_000);

type CacheEntry = { at: number; campaigns: CompiledCampaign[] };
const cache = new Map<string, CacheEntry>();

function cacheKey(slug: string, currency: string): string {
  return `${slug.toLowerCase().trim()}|${currency}`;
}

export function invalidateCampaigns(slug?: string) {
  if (!slug) {
    cache.clear();
    return;
  }
  const prefix = `${slug.toLowerCase().trim()}|`;
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
}

export type CampaignSourceCtx = {
  tenant: { slug: string };
  models: Pick<TenantModels, "Campaign">;
};

/**
 * Compiled campaigns for a store, most-recent first isn't guaranteed — the
 * engine sorts by priority/createdAt itself. `includeDrafts` (the admin
 * simulator) always reads fresh and is never cached, so a not-yet-saved
 * or draft campaign is never accidentally served to a real checkout.
 */
export async function getCompiledCampaigns(
  ctx: CampaignSourceCtx,
  currency: string,
  opts: { fresh?: boolean; includeDrafts?: boolean } = {}
): Promise<CompiledCampaign[]> {
  if (opts.includeDrafts) {
    const docs = await ctx.models.Campaign.find({ status: { $in: ["draft", "active", "paused"] } }).lean<RawCampaignDoc[]>();
    return docs.map((d) => compileCampaign(d, currency));
  }

  const key = cacheKey(ctx.tenant.slug, currency);
  if (!opts.fresh) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.campaigns;
  }

  const docs = await ctx.models.Campaign.find({ status: "active" }).lean<RawCampaignDoc[]>();
  const campaigns = docs.map((d) => compileCampaign(d, currency));
  cache.set(key, { at: Date.now(), campaigns });
  return campaigns;
}
