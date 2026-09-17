import type { PipelineStage } from "mongoose";

import type { DateRange, Granularity } from "./range";

/**
 * Money fallback expressions.
 *
 * `merchandiseRevenue` / `netRevenue` are denormalized at write time (see
 * lib/models/Order.ts) so pipelines can `$sum` a plain field, but orders
 * written before that migration ran don't have them. Every pipeline here
 * falls back to deriving the same figure inline, mirroring the math in
 * lib/orderTotals.ts, so analytics are correct immediately and get cheaper
 * once `scripts/migrate-analytics.mjs` backfills the fields.
 */
const merchandiseRevenueExpr = {
  $ifNull: [
    "$merchandiseRevenue",
    {
      $sum: {
        $map: {
          input: { $ifNull: ["$products", []] },
          as: "p",
          in: {
            $multiply: [{ $ifNull: ["$$p.price", 0] }, { $ifNull: ["$$p.quantity", 0] }],
          },
        },
      },
    },
  ],
};

const netRevenueExpr = {
  $ifNull: [
    "$netRevenue",
    {
      $subtract: [
        { $subtract: [{ $ifNull: ["$totalAmount", 0] }, { $ifNull: ["$taxAmount", 0] }] },
        { $ifNull: ["$shippingAmount", 0] },
      ],
    },
  ],
};

const unitsExpr = {
  $sum: {
    $map: {
      input: { $ifNull: ["$products", []] },
      as: "p",
      in: { $ifNull: ["$$p.quantity", 0] },
    },
  },
};

export const moneyExprs = { merchandiseRevenueExpr, netRevenueExpr, unitsExpr };

function paidMatch(range: DateRange): PipelineStage.Match {
  return {
    $match: {
      createdAt: { $gte: range.start, $lte: range.end },
      paymentStatus: "Paid",
    },
  };
}

const aggregateTotals = {
  _id: null as null,
  revenue: { $sum: { $ifNull: ["$totalAmount", 0] } },
  netRevenue: { $sum: netRevenueExpr },
  merchandiseRevenue: { $sum: merchandiseRevenueExpr },
  orders: { $sum: 1 },
  units: { $sum: unitsExpr },
  discountTotal: { $sum: { $ifNull: ["$discountAmount", 0] } },
  taxTotal: { $sum: { $ifNull: ["$taxAmount", 0] } },
  shippingTotal: { $sum: { $ifNull: ["$shippingAmount", 0] } },
  refundTotal: { $sum: { $ifNull: ["$refundedAmount", 0] } },
};

/**
 * One round trip: current-period totals + previous-period totals, each
 * branch starting with an indexed $match on {paymentStatus, createdAt} so
 * Mongo's planner can use the compound index per facet branch.
 */
export function kpiFacetPipeline(range: DateRange, previous: DateRange): PipelineStage[] {
  return [
    {
      $facet: {
        current: [paidMatch(range), { $group: aggregateTotals }],
        previous: [paidMatch(previous), { $group: aggregateTotals }],
      },
    },
  ];
}

const dateFormatByGranularity: Record<Granularity, string> = {
  day: "%Y-%m-%d",
  week: "%G-W%V",
  month: "%Y-%m",
};

/** Revenue/orders/units bucketed by day, week, or month - server-side, indexed. */
export function revenueSeriesPipeline(range: DateRange, granularity: Granularity): PipelineStage[] {
  return [
    paidMatch(range),
    {
      $group: {
        _id: { $dateToString: { format: dateFormatByGranularity[granularity], date: "$createdAt" } },
        revenue: { $sum: { $ifNull: ["$totalAmount", 0] } },
        netRevenue: { $sum: netRevenueExpr },
        orders: { $sum: 1 },
        units: { $sum: unitsExpr },
        firstDate: { $min: "$createdAt" },
      },
    },
    { $sort: { _id: 1 } },
  ];
}

/** Fulfillment status counts - separate from payment status. */
export function orderStatusBreakdownPipeline(range: DateRange): PipelineStage[] {
  return [
    { $match: { createdAt: { $gte: range.start, $lte: range.end } } },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ];
}

export function channelSplitPipeline(range: DateRange): PipelineStage[] {
  return [
    paidMatch(range),
    {
      $group: {
        _id: { $ifNull: ["$channel", "web"] },
        orders: { $sum: 1 },
        revenue: { $sum: { $ifNull: ["$totalAmount", 0] } },
      },
    },
    { $sort: { revenue: -1 } },
  ];
}

export function paymentMethodPipeline(range: DateRange): PipelineStage[] {
  return [
    paidMatch(range),
    {
      $group: {
        _id: { $ifNull: ["$paymentMethod", "Unknown"] },
        orders: { $sum: 1 },
        revenue: { $sum: { $ifNull: ["$totalAmount", 0] } },
      },
    },
    { $sort: { revenue: -1 } },
  ];
}

/** Top products by units sold, unwinding line items. productId is null for
 * custom/one-off line items with no catalog reference. */
export function topProductsPipeline(range: DateRange, limit: number): PipelineStage[] {
  return [
    paidMatch(range),
    { $unwind: "$products" },
    {
      $group: {
        _id: { $ifNull: ["$products.product", "$products.title"] },
        productId: { $first: "$products.product" },
        title: { $first: { $ifNull: ["$products.title", "$products.customName"] } },
        image: { $first: "$products.image" },
        quantitySold: { $sum: { $ifNull: ["$products.quantity", 0] } },
        revenue: {
          $sum: {
            $multiply: [{ $ifNull: ["$products.price", 0] }, { $ifNull: ["$products.quantity", 0] }],
          },
        },
        orders: { $sum: 1 },
      },
    },
    { $sort: { quantitySold: -1 } },
    { $limit: limit },
  ];
}

/** Revenue/units rolled up by catalog category via $lookup - needs the
 * Product collection's name on the same tenant connection. */
export function categoryPerformancePipeline(
  range: DateRange,
  productCollectionName: string
): PipelineStage[] {
  return [
    paidMatch(range),
    { $unwind: "$products" },
    { $match: { "products.product": { $ne: null } } },
    {
      $lookup: {
        from: productCollectionName,
        localField: "products.product",
        foreignField: "_id",
        as: "catalog",
      },
    },
    { $unwind: { path: "$catalog", preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: {
          category: { $ifNull: ["$catalog.category", "Uncategorized"] },
          subcategory: "$catalog.subcategory",
        },
        revenue: {
          $sum: {
            $multiply: [{ $ifNull: ["$products.price", 0] }, { $ifNull: ["$products.quantity", 0] }],
          },
        },
        quantitySold: { $sum: { $ifNull: ["$products.quantity", 0] } },
        productIds: { $addToSet: "$catalog._id" },
      },
    },
    { $sort: { revenue: -1 } },
  ];
}

/**
 * Splits paid orders in range by whether the ordering customer's first-ever
 * order falls in this range (new) or earlier (returning). Depends on
 * `Customer.firstOrderAt`, backfilled by scripts/migrate-analytics.mjs; a
 * customer with no resolvable record (deleted, or pre-migration and never
 * backfilled) is counted under `unknown` rather than guessed.
 */
export function newVsReturningPipeline(
  range: DateRange,
  customerCollectionName: string
): PipelineStage[] {
  return [
    paidMatch(range),
    {
      $lookup: {
        from: customerCollectionName,
        localField: "customerEmail",
        foreignField: "email",
        as: "customer",
      },
    },
    { $unwind: { path: "$customer", preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: "$customerEmail",
        firstOrderAt: { $first: "$customer.firstOrderAt" },
        revenue: { $sum: { $ifNull: ["$totalAmount", 0] } },
      },
    },
    {
      $group: {
        _id: {
          $cond: [
            { $eq: ["$firstOrderAt", null] },
            "unknown",
            { $cond: [{ $gte: ["$firstOrderAt", range.start] }, "new", "returning"] },
          ],
        },
        customers: { $sum: 1 },
        revenue: { $sum: "$revenue" },
      },
    },
  ];
}

export function inventorySummaryPipeline(): PipelineStage[] {
  return [
    { $match: { archivedAt: { $exists: false } } },
    {
      $group: {
        _id: null,
        totalStockUnits: { $sum: { $ifNull: ["$stock", 0] } },
        totalStockValue: {
          $sum: {
            $multiply: [
              { $ifNull: ["$stock", 0] },
              { $ifNull: ["$cost", { $ifNull: ["$price", 0] }] },
            ],
          },
        },
        outOfStockCount: { $sum: { $cond: [{ $lte: [{ $ifNull: ["$stock", 0] }, 0] }, 1, 0] } },
        lowStockCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $gt: [{ $ifNull: ["$stock", 0] }, 0] },
                  { $lte: ["$stock", { $ifNull: ["$lowStockThreshold", 10] }] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ];
}
