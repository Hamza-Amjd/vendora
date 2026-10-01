/**
 * Shared validation for a Campaign — used by the admin form (via
 * zodResolver) and by the admin API routes. One flat schema with a
 * `superRefine` per type, rather than a discriminated union: the form
 * renders one "benefit" section at a time keyed off `type`, so a flat
 * shape with optional sub-objects matches how the UI actually collects
 * the data, and the server strips whichever sub-objects don't apply
 * before saving (see compile.ts / the admin API routes).
 */
import { z } from "zod";

export const CAMPAIGN_TYPES = [
  "free_shipping",
  "order_discount",
  "product_discount",
  "volume",
  "bxgy",
  "gift",
] as const;
export type CampaignTypeValue = (typeof CAMPAIGN_TYPES)[number];

/**
 * Per-phase rollout gate. A type not yet `enabled` can't be created or
 * edited into — see the superRefine below and the admin API routes, which
 * both check this. Flip to `true` as each phase ships its engine stage
 * and admin form section.
 */
export const TYPE_META: Record<CampaignTypeValue, { label: string; enabled: boolean }> = {
  free_shipping: { label: "Free shipping", enabled: true },
  order_discount: { label: "Order discount", enabled: true },
  product_discount: { label: "Product discount", enabled: true },
  volume: { label: "Volume discount", enabled: true },
  bxgy: { label: "Buy X, get Y", enabled: true },
  gift: { label: "Free gift", enabled: true },
};

const TargetsSchema = z
  .object({
    all: z.boolean().default(true),
    productIds: z.array(z.string()).default([]),
    collectionIds: z.array(z.string()).default([]),
    categories: z.array(z.string()).default([]),
    excludeProductIds: z.array(z.string()).default([]),
  })
  .default({});

// Two distinct tier shapes (not one shared schema) so a form's useFieldArray
// append() only ever needs the fields that type actually has.
const OrderTierSchema = z.object({
  min: z.number().min(0).default(0),
  value: z.number().min(0).default(0),
});

const VolumeTierSchema = z.object({
  minQty: z.number().min(0).default(0),
  kind: z.enum(["percent", "fixed"]).default("percent"),
  value: z.number().min(0).default(0),
});

const ShippingBenefitSchema = z
  .object({
    mode: z.enum(["free", "flat", "percent"]).default("free"),
    value: z.number().min(0).default(0),
  })
  .default({});

const DiscountBenefitSchema = z
  .object({
    kind: z.enum(["percent", "fixed"]).default("percent"),
    value: z.number().min(0).default(0),
    maxAmount: z.number().min(0).default(0),
    tiers: z.array(OrderTierSchema).default([]),
  })
  .default({});

const VolumeBenefitSchema = z.object({ tiers: z.array(VolumeTierSchema).default([]) }).default({});

const BxgyBenefitSchema = z
  .object({
    buyQty: z.number().int().min(1).default(1),
    buy: TargetsSchema,
    getQty: z.number().int().min(1).default(1),
    get: TargetsSchema,
    kind: z.enum(["percent", "fixed"]).default("percent"),
    value: z.number().min(0).default(100),
    maxApplications: z.number().int().min(0).default(0),
  })
  .default({});

const GiftBenefitSchema = z
  .object({
    productId: z.string().default(""),
    size: z.string().default(""),
    quantity: z.number().int().min(1).default(1),
    requireStock: z.boolean().default(false),
  })
  .default({});

const BenefitSchema = z
  .object({
    shipping: ShippingBenefitSchema,
    discount: DiscountBenefitSchema,
    volume: VolumeBenefitSchema,
    bxgy: BxgyBenefitSchema,
    gift: GiftBenefitSchema,
  })
  .default({});

const AnnouncementSchema = z
  .object({
    enabled: z.boolean().default(false),
    text: z.string().max(200).default(""),
    link: z.string().max(300).default(""),
    showCountdown: z.boolean().default(false),
  })
  .default({});

const PopupSchema = z
  .object({
    enabled: z.boolean().default(false),
    headline: z.string().max(120).default(""),
    body: z.string().max(500).default(""),
    image: z.string().default(""),
    ctaLabel: z.string().max(40).default(""),
    captureEmail: z.boolean().default(true),
    consentText: z.string().max(300).default(""),
    delaySeconds: z.number().min(0).max(120).default(0),
    frequency: z.enum(["once", "session", "daily"]).default("once"),
    pages: z.array(z.string()).default([]),
    successHeadline: z.string().max(120).default(""),
    successBody: z.string().max(500).default(""),
  })
  .default({});

const DisplaySchema = z
  .object({
    badge: z.string().max(40).default(""),
    progressMessage: z.string().max(200).default(""),
    appliedMessage: z.string().max(200).default(""),
    showProgressBar: z.boolean().default(true),
    announcement: AnnouncementSchema,
    popup: PopupSchema,
  })
  .default({});

/**
 * Un-refined — no superRefine, so it never throws for a type-specific rule
 * like "order_discount needs a value or a tier". Used to build defaults
 * (CampaignForm's buildDefaults) before the rest of a template's fields
 * have been merged in; CampaignInputSchema below is what actually
 * validates a submission.
 */
export const CampaignObjectSchema = z
  .object({
    name: z.string().trim().min(2, "Name is required").max(120),
    title: z.string().trim().min(2, "Title is required").max(160),
    description: z.string().trim().max(2000).default(""),

    type: z.enum(CAMPAIGN_TYPES),
    status: z.enum(["draft", "active", "paused", "archived"]).default("draft"),
    trigger: z.enum(["automatic", "code"]).default("automatic"),

    // Accepts anything `new Date()` can parse — including a bare
    // `<input type="datetime-local">` value ("2026-10-05T14:30", no
    // offset), which the admin form sends as the store's local time.
    // Validity is checked in the superRefine below so the error lands on
    // the right field instead of zod's generic datetime-format message.
    startsAt: z.string().nullable().optional(),
    endsAt: z.string().nullable().optional(),
    priority: z.number().int().default(0),

    combinesWith: z
      .object({
        product: z.boolean().default(true),
        order: z.boolean().default(true),
        shipping: z.boolean().default(true),
      })
      .default({}),

    conditions: z
      .object({
        minSubtotal: z.number().min(0).default(0),
        minQuantity: z.number().min(0).default(0),
        customer: z.enum(["all", "first_order", "returning"]).default("all"),
        targets: TargetsSchema,
      })
      .default({}),

    limits: z
      .object({
        totalUses: z.number().int().min(0).default(0),
        perCustomer: z.number().int().min(0).default(0),
      })
      .default({}),

    benefit: BenefitSchema,
    display: DisplaySchema,
  });

export const CampaignInputSchema = CampaignObjectSchema.superRefine((val, ctx) => {
    if (!TYPE_META[val.type].enabled) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["type"],
        message: `${TYPE_META[val.type].label} campaigns aren't available yet.`,
      });
    }

    if (val.startsAt && Number.isNaN(new Date(val.startsAt).getTime())) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["startsAt"], message: "Invalid start date." });
    }
    if (val.endsAt && Number.isNaN(new Date(val.endsAt).getTime())) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endsAt"], message: "Invalid end date." });
    }
    if (val.endsAt && val.startsAt && new Date(val.endsAt) <= new Date(val.startsAt)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endsAt"], message: "End must be after start." });
    }

    if (val.type === "free_shipping" && val.benefit.shipping.mode === "flat" && val.benefit.shipping.value <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["benefit", "shipping", "value"],
        message: "Flat discount amount must be greater than 0.",
      });
    }
    if (val.type === "free_shipping" && val.benefit.shipping.mode === "percent" && val.benefit.shipping.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["benefit", "shipping", "value"],
        message: "Percent cannot exceed 100.",
      });
    }

    if (val.type === "order_discount" || val.type === "product_discount") {
      const d = val.benefit.discount;
      if (d.tiers.length === 0 && d.value <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["benefit", "discount", "value"],
          message: "Enter a discount amount, or add at least one spend tier.",
        });
      }
      if (d.kind === "percent") {
        if (d.value > 100) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["benefit", "discount", "value"], message: "Percent cannot exceed 100." });
        }
        d.tiers.forEach((t, i) => {
          if (t.value > 100) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["benefit", "discount", "tiers", i, "value"], message: "Percent cannot exceed 100." });
          }
        });
      }
    }

    if (val.type === "volume" && val.benefit.volume.tiers.length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["benefit", "volume", "tiers"], message: "Add at least one quantity tier." });
    }

    if (val.type === "bxgy" && val.benefit.bxgy.kind === "percent" && val.benefit.bxgy.value > 100) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["benefit", "bxgy", "value"], message: "Percent cannot exceed 100." });
    }

    if (val.type === "gift" && !val.benefit.gift.productId.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["benefit", "gift", "productId"], message: "Enter the gift product's ID." });
    }
  });

export type CampaignInput = z.infer<typeof CampaignInputSchema>;

export const CampaignStatusPatchSchema = z.object({
  status: z.enum(["draft", "active", "paused", "archived"]),
});

/** Strip benefit sub-documents that don't match `type`, so an edit that reused an old type's data doesn't linger. */
export function pruneBenefit(input: CampaignInput): CampaignInput {
  const empty = BenefitSchema.parse({});
  const kept: CampaignInput["benefit"] = { ...empty };
  switch (input.type) {
    case "free_shipping":
      kept.shipping = input.benefit.shipping;
      break;
    case "order_discount":
    case "product_discount":
      kept.discount = input.benefit.discount;
      break;
    case "volume":
      kept.volume = input.benefit.volume;
      break;
    case "bxgy":
      kept.bxgy = input.benefit.bxgy;
      break;
    case "gift":
      kept.gift = input.benefit.gift;
      break;
  }
  return { ...input, benefit: kept };
}
