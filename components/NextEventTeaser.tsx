import Link from "next/link";
import { DateLeaf, KindChip } from "@/components/events";
import { copy } from "@/content/copy";
import { db } from "@/lib/db";
import { EVENT_KINDS, formatEventDayLong } from "@/lib/events";

/**
 * For accounts without a membership: the next members' event (kind, title and day only), and
 * the way to a ticket. Venue, time and the ticket itself stay for members. Nothing when no event is coming.
 */
export async function NextEventTeaser({ cta = true, className = "" }: { cta?: boolean; className?: string }) {
  const now = new Date();
  const event = await db.event.findFirst({
    where: { published: true, OR: [{ startsAt: { gte: now } }, { endsAt: { gte: now } }] },
    orderBy: { startsAt: "asc" },
    select: { kind: true, title: true, startsAt: true },
  });
  if (!event) return null;
  const t = copy.events.teaser;
  return (
    <section aria-label={t.kicker} className={`ed-card ${EVENT_KINDS[event.kind].cls} p-5 text-left ${className}`}>
      <p className="ed-kicker">{t.kicker}</p>
      <div className="mt-3 flex items-start gap-4">
        <DateLeaf at={event.startsAt} />
        <div className="min-w-0 flex-1">
          <KindChip kind={event.kind} />
          <p className="mt-1.5 font-serif text-[1.375rem] leading-tight">{event.title}</p>
          <p className="mt-1 text-[0.875rem] text-mute">{formatEventDayLong(event.startsAt)}</p>
        </div>
      </div>
      <p className="mt-4 text-[0.9375rem]">🔒 {t.locked}</p>
      {cta && (
        <Link href="/dashboard/membership" className="btn mt-4 w-full sm:w-auto">
          {t.cta}
        </Link>
      )}
    </section>
  );
}
