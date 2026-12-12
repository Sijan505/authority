// Where an offer stands for members right now (Admin → Offers). Matches liveOffersWhere in
// lib/queries.ts: live when switched on and now is within validFrom … validUntil.

export type OfferStatus = "live" | "scheduled" | "expired" | "hidden";

export const OFFER_STATUS: Record<OfferStatus, { label: string; note: string; badge: string }> = {
  live: { label: "Live now", note: "Members can use these", badge: "pay-status-ok" },
  scheduled: { label: "Scheduled", note: "Start on a later date", badge: "adm-badge-gold" },
  expired: { label: "Expired", note: "Past their end date", badge: "adm-badge-mute" },
  hidden: { label: "Hidden", note: "Switched off", badge: "pay-status-no" },
};

export function offerStatus(o: { active: boolean; validFrom: Date | null; validUntil: Date | null }, now: Date): OfferStatus {
  if (!o.active) return "hidden";
  if (o.validUntil && o.validUntil.getTime() < now.getTime()) return "expired";
  if (o.validFrom && o.validFrom.getTime() > now.getTime()) return "scheduled";
  return "live";
}
