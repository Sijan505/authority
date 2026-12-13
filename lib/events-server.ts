import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { EventSummary } from "@/components/events";
import { db } from "@/lib/db";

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
