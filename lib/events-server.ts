import "server-only";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import type { EventSummary } from "@/components/events";
import type { Viewer } from "@/lib/access";
import { db } from "@/lib/db";
import { activeMemberWhere } from "@/lib/social";

/**
 * Events (the calendar, each event's details, tickets) are for members whose membership was paid
 * for: an active membership and at least one payment an admin verified. Memberships given without
 * a payment (test accounts, grants) still open the app, but not events. Admins always see them.
 */
export const paidMemberWhere = (): Prisma.UserWhereInput => ({ ...activeMemberWhere(), payments: { some: { status: "VERIFIED" } } });

/** True if this viewer may open events, their details and tickets. Cached per request. */
export const canSeeEvents = cache(async (viewer: Viewer | null) => {
  if (!viewer || viewer.suspended) return false;
  // Any admin account (staff), even when its admin password session has timed out: admins never need a membership.
  if (viewer.staff || viewer.isAdmin) return true;
  if (viewer.plan !== "PRO") return false;
  return (await db.payment.count({ where: { userId: viewer.user.id, status: "VERIFIED" } })) > 0;
});

/** Published events matching `where`, soonest first, with how many are going and whether the viewer is. */
export async function eventSummaries(where: Prisma.EventWhereInput, viewerId: string, take?: number): Promise<EventSummary[]> {
  const rows = await db.event.findMany({
    where: { published: true, ...where },
    orderBy: { startsAt: "asc" },
    take,
    select: {
      id: true,
      kind: true,
      title: true,
      venue: true,
      city: true,
      startsAt: true,
      endsAt: true,
      capacity: true,
      _count: { select: { rsvps: true } },
      rsvps: { where: { userId: viewerId }, select: { userId: true } },
    },
  });
  return rows.map(({ _count, rsvps, ...e }) => ({ ...e, going: _count.rsvps, mine: rsvps.length > 0 }));
}

/** Events still to come (or happening now), soonest first. */
export function upcomingEvents(viewerId: string, take?: number) {
  const now = new Date();
  return eventSummaries({ OR: [{ startsAt: { gte: now } }, { endsAt: { gte: now } }] }, viewerId, take);
}
