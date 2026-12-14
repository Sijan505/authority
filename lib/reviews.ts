import "server-only";
import { hiddenUserIds } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";

// Loads the reviews shown on a place or event page. Reviews by members the viewer has blocked
// (or who blocked them) are left out, and the viewer's own review comes first.

export type ReviewItem = {
  id: string;
  rating: number;
  body: string;
  createdAt: Date;
  edited: boolean;
  user: { id: string; name: string | null; image: string | null };
};

export type ReviewSummary = { average: number | null; count: number; items: ReviewItem[]; mine: ReviewItem | null };

const userSelect = { select: { id: true, name: true, image: true, photoUpdatedAt: true } } as const;

export async function loadReviews(kind: "place" | "event", targetId: string, viewerId: string): Promise<ReviewSummary> {
  const hidden = await hiddenUserIds(viewerId);
  const where = { userId: { notIn: hidden } };
  const rows =
    kind === "place"
      ? await db.placeReview.findMany({ where: { placeId: targetId, ...where }, orderBy: { createdAt: "desc" }, take: 200, include: { user: userSelect } })
      : await db.eventReview.findMany({ where: { eventId: targetId, ...where }, orderBy: { createdAt: "desc" }, take: 200, include: { user: userSelect } });

  const items: ReviewItem[] = rows.map((r) => ({
    id: r.id,
    rating: r.rating,
    body: r.body,
    createdAt: r.createdAt,
    edited: r.updatedAt.getTime() - r.createdAt.getTime() > 60_000,
    user: { id: r.user.id, name: r.user.name, image: photoUrl(r.user) },
  }));
  const mine = items.find((i) => i.user.id === viewerId) ?? null;
  const count = items.length;
  const average = count ? items.reduce((s, i) => s + i.rating, 0) / count : null;
  return { average, count, items: mine ? [mine, ...items.filter((i) => i !== mine)] : items, mine };
}

/** Average rating and count for many events at once (admin list). */
export async function eventRatings(eventIds: string[]) {
  if (!eventIds.length) return new Map<string, { average: number; count: number }>();
  const groups = await db.eventReview.groupBy({ by: ["eventId"], where: { eventId: { in: eventIds } }, _avg: { rating: true }, _count: { _all: true } });
  return new Map(groups.map((g) => [g.eventId, { average: g._avg.rating ?? 0, count: g._count._all }]));
}

/** Average rating and count for many places at once (place lists). */
export async function placeRatings(placeIds: string[]) {
  if (!placeIds.length) return new Map<string, { average: number; count: number }>();
  const groups = await db.placeReview.groupBy({ by: ["placeId"], where: { placeId: { in: placeIds } }, _avg: { rating: true }, _count: { _all: true } });
  return new Map(groups.map((g) => [g.placeId, { average: g._avg.rating ?? 0, count: g._count._all }]));
}
