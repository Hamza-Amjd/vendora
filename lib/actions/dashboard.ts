/**
 * Thin adapter over lib/analytics/queries.ts for the dashboard home page.
 *
 * The old version of this file ran every aggregation in JS - it loaded every
 * paid order for the period with `.lean()` (twice, for the same range) and
 * reduced client-side. That doesn't scale past a small store and can't use
 * the indexes added on Order/Product/Customer. The real logic now lives in
 * lib/analytics/, built on Mongo aggregation pipelines; this file only keeps
 * the entry point + period parsing that (dashboard)/(home)/page.tsx expects.
 */
import { requireSessionModels } from "../session-server";
import { getDashboardSummary as getSummary } from "../analytics/queries";
import { presetRange, type DashboardPeriod } from "../analytics/range";

export type { DashboardPeriod };

export async function getDashboardSummary(period: DashboardPeriod = "30") {
  const scope = await requireSessionModels();
  const range = period === "custom" ? presetRange("30") : presetRange(period);
  return getSummary(scope.models, period, range);
}
