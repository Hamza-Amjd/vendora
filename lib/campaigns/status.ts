/** Derived campaign status for display — the stored `status` plus schedule. */
export type DerivedStatus = "draft" | "scheduled" | "live" | "paused" | "expired" | "archived";

export type StatusInput = {
  status: "draft" | "active" | "paused" | "archived";
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
};

export function deriveStatus(doc: StatusInput, now: Date = new Date()): DerivedStatus {
  if (doc.status === "archived") return "archived";
  if (doc.status === "draft") return "draft";
  if (doc.status === "paused") return "paused";

  // status === "active"
  const nowMs = now.getTime();
  const endsAt = doc.endsAt ? new Date(doc.endsAt).getTime() : null;
  const startsAt = doc.startsAt ? new Date(doc.startsAt).getTime() : null;

  if (endsAt !== null && nowMs > endsAt) return "expired";
  if (startsAt !== null && nowMs < startsAt) return "scheduled";
  return "live";
}
