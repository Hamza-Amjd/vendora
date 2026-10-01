/**
 * Starting points for the "New campaign" gallery — each one pre-fills the
 * form with a common, named promotion, already shaped to this store's
 * schema. Nothing here is special beyond being a partial CampaignInput;
 * an admin can change anything before saving, same as a template-free
 * "start from scratch" campaign.
 */
import type { CampaignInput } from "./schema";

export type CampaignTemplate = {
  id: string;
  label: string;
  description: string;
  /** `benefit`/`display`, when given, only need the one sub-key this template cares about — see CampaignForm's applyTemplate. */
  defaults: Partial<Omit<CampaignInput, "benefit" | "display">> & {
    benefit?: Partial<CampaignInput["benefit"]>;
    display?: Partial<CampaignInput["display"]>;
  };
};

export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  {
    id: "first-order-free-shipping",
    label: "First-order free shipping",
    description: "Free shipping over a spend threshold, only for a customer's first order.",
    defaults: {
      type: "free_shipping",
      name: "First order free shipping",
      title: "Free shipping on your first order",
      conditions: { customer: "first_order", minSubtotal: 40, minQuantity: 0, targets: { all: true, productIds: [], collectionIds: [], categories: [], excludeProductIds: [] } },
      benefit: { shipping: { mode: "free", value: 0 } },
      display: { badge: "First order perk" },
    },
  },
  {
    id: "spend-and-save",
    label: "Spend & save tiers",
    description: "Spend $50, save $5. Spend $100, save $15.",
    defaults: {
      type: "order_discount",
      name: "Spend and save",
      title: "Spend more, save more",
      benefit: {
        discount: { kind: "fixed", value: 0, maxAmount: 0, tiers: [{ min: 50, value: 5 }, { min: 100, value: 15 }] },
      },
    },
  },
  {
    id: "bogo",
    label: "Buy one, get one free",
    description: "Buy 1, get 1 free (the cheaper item).",
    defaults: {
      type: "bxgy",
      name: "Buy one get one free",
      title: "Buy one, get one free",
      benefit: {
        bxgy: {
          buyQty: 1,
          buy: { all: true, productIds: [], collectionIds: [], categories: [], excludeProductIds: [] },
          getQty: 1,
          get: { all: true, productIds: [], collectionIds: [], categories: [], excludeProductIds: [] },
          kind: "percent",
          value: 100,
          maxApplications: 0,
        },
      },
    },
  },
  {
    id: "buy-3-save-10",
    label: "Buy 3+, save 10%",
    description: "A quantity break — the more they buy, the more they save.",
    defaults: {
      type: "volume",
      name: "Buy 3 or more, save 10%",
      title: "Buy 3+, save 10%",
      benefit: {
        volume: { tiers: [{ minQty: 3, kind: "percent", value: 10 }] },
      },
    },
  },
  {
    id: "free-gift",
    label: "Free gift over $X",
    description: "Spend enough and a chosen product is added to the cart for free.",
    defaults: {
      type: "gift",
      name: "Free gift with purchase",
      title: "Free gift with your order",
      conditions: { customer: "all", minSubtotal: 75, minQuantity: 0, targets: { all: true, productIds: [], collectionIds: [], categories: [], excludeProductIds: [] } },
    },
  },
  {
    id: "flash-sale",
    label: "Flash sale — % off a collection",
    description: "A time-boxed percent discount on a collection — set the schedule after picking this.",
    defaults: {
      type: "product_discount",
      name: "Flash sale",
      title: "Flash sale",
      benefit: { discount: { kind: "percent", value: 20, maxAmount: 0, tiers: [] } },
    },
  },
];
