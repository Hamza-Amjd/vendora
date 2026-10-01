/**
 * Code generation, resolution and locking for code-triggered campaigns.
 * Pure DB logic (not the pure engine) — this is where submitted code
 * strings become (or fail to become) entries in the engine's `codes` map.
 */
import crypto from "node:crypto";
import type { TenantModels } from "@/lib/tenant-db";
import type { RejectReason } from "./types";

// No 0/O/1/I/L — ambiguous to read aloud or type from a receipt.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const MAX_CODES_PER_REQUEST = 5;
const SINGLE_USE_LOCK_TTL_MS = 30 * 60 * 1000;

export function normalizeCode(code: unknown): string | null {
  if (typeof code !== "string") return null;
  const cleaned = code.trim().toUpperCase().replace(/\s+/g, "");
  return cleaned || null;
}

function randomCode(length: number): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return out;
}

/**
 * Inserts up to `count` unique codes for a campaign. Collisions (another
 * campaign, or this very call, already owns that string) are resolved by
 * re-querying what actually landed in the DB and generating fresh
 * candidates for the shortfall — robust to whatever shape `insertMany`'s
 * duplicate-key error takes, rather than parsing it.
 */
export async function generateBatch(
  CampaignCode: TenantModels["CampaignCode"],
  params: { campaignId: string; count: number; batchId: string; prefix?: string; length?: number; maxUses?: number; assignedEmailKey?: string }
): Promise<string[]> {
  const { campaignId, count, batchId, prefix = "", length = 8, maxUses = 1, assignedEmailKey } = params;
  const confirmed = new Set<string>();
  let attempts = 0;

  while (confirmed.size < count && attempts < 10) {
    attempts++;
    const need = count - confirmed.size;
    const candidates = new Set<string>();
    while (candidates.size < need) candidates.add(`${prefix}${randomCode(length)}`);

    const docs = Array.from(candidates).map((code) => ({
      campaign: campaignId,
      code,
      maxUses,
      batchId,
      uses: 0,
      disabled: false,
      ...(assignedEmailKey ? { assignedEmailKey } : {}),
    }));

    try {
      await CampaignCode.insertMany(docs, { ordered: false });
      for (const c of candidates) confirmed.add(c);
    } catch {
      // Some of `candidates` collided with an existing code (ours or
      // another campaign's) — find out which succeeded by asking the DB,
      // not by trusting the error shape.
      const landed: string[] = await CampaignCode.find({ code: { $in: Array.from(candidates) }, batchId }).distinct("code");
      for (const c of landed) confirmed.add(c);
    }
  }

  return Array.from(confirmed);
}

export type ResolvedCodeEntry = { campaignId: string; code: string; codeId: string; maxUses: number };

/**
 * Looks up each submitted code string and splits them into ones usable by
 * the engine (`resolved`, keyed by campaignId — what EngineInput.codes
 * wants) and ones that fail a DB-level check the engine can't see
 * (disabled, exhausted, or assigned to a different email) along with why.
 * A code matching no document at all is reported `not_found` here too —
 * the engine only ever sees codes that already resolved to a campaign.
 */
export async function resolveCodes(
  CampaignCode: TenantModels["CampaignCode"],
  codes: string[] | undefined,
  emailKey: string | null
): Promise<{ resolved: Map<string, ResolvedCodeEntry>; preRejected: { code: string; reason: RejectReason }[] }> {
  const normalized = Array.from(new Set((codes ?? []).map(normalizeCode).filter((c): c is string => !!c))).slice(
    0,
    MAX_CODES_PER_REQUEST
  );
  if (normalized.length === 0) return { resolved: new Map(), preRejected: [] };

  const docs = await CampaignCode.find({ code: { $in: normalized } }).lean<any[]>();
  const byCode = new Map(docs.map((d) => [d.code, d]));

  const resolved = new Map<string, ResolvedCodeEntry>();
  const preRejected: { code: string; reason: RejectReason }[] = [];

  for (const code of normalized) {
    const doc = byCode.get(code);
    if (!doc) {
      preRejected.push({ code, reason: "not_found" });
      continue;
    }
    if (doc.disabled) {
      preRejected.push({ code, reason: "disabled" });
      continue;
    }
    if (doc.maxUses > 0 && doc.uses >= doc.maxUses) {
      preRejected.push({ code, reason: "usage_limit" });
      continue;
    }
    if (doc.assignedEmailKey && doc.assignedEmailKey !== emailKey) {
      preRejected.push({ code, reason: "assigned_to_other" });
      continue;
    }
    resolved.set(String(doc.campaign), { campaignId: String(doc.campaign), code: doc.code, codeId: String(doc._id), maxUses: doc.maxUses });
  }

  return { resolved, preRejected };
}

/**
 * Reserves a single-use code (maxUses === 1) for the next 30 minutes so a
 * second concurrent checkout with the same code fails fast instead of both
 * succeeding. Re-locking with the same `lockRef` (e.g. retrying the same
 * checkout attempt) always succeeds. A shared/multi-use code should never
 * be passed here — callers check `maxUses === 1` first (see
 * app/api/checkout/route.ts), since locking a shared code would block
 * every other customer from using it for 30 minutes.
 */
export async function lockSingleUse(CampaignCode: TenantModels["CampaignCode"], codeId: string, lockRef: string): Promise<boolean> {
  const now = new Date();
  const res = await CampaignCode.updateOne(
    {
      _id: codeId,
      $or: [{ lockRef: null }, { lockRef: { $exists: false } }, { lockedUntil: { $lt: now } }, { lockRef }],
    },
    { $set: { lockRef, lockedUntil: new Date(now.getTime() + SINGLE_USE_LOCK_TTL_MS) } }
  );
  return res.matchedCount === 1;
}

/** Marks a code redeemed by a completed order, releasing its lock. Safe to call even if it was never locked (shared codes). */
export async function redeemCode(CampaignCode: TenantModels["CampaignCode"], codeId: string, orderId: string): Promise<void> {
  await CampaignCode.updateOne(
    { _id: codeId },
    { $inc: { uses: 1 }, $set: { redeemedAt: new Date(), orderId, lockRef: null, lockedUntil: null } }
  );
}
