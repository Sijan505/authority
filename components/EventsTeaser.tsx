import Link from "next/link";
import { DateLeaf, KindChip } from "@/components/events";
import { copy } from "@/content/copy";
import { EVENT_KINDS, formatEventDay, formatEventTime } from "@/lib/events";
import { upcomingEvents } from "@/lib/events-server";

/** The next two events, at the top of Connect, with a link to the full calendar. Nothing if none. */
export async function EventsTeaser({ userId }: { userId: string }) {
  const t = copy.events;
  const events = await upcomingEvents(userId, 2);
  if (events.length === 0) return null;
  return (
    <section aria-labelledby="ev-teaser-h" className="ev-teaser ed-card mb-6 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2">
        <h2 id="ev-teaser-h" className="ed-kicker text-tika">
          {t.kicker}
        </h2>
        <Link href="/app/events" className="text-[0.8125rem] font-medium text-tika hover:underline">
          {t.seeAll} ›
        </Link>
      </div>
      <ul className="divide-y divide-line">
        {events.map((e) => (
          <li key={e.id}>
            <Link href={`/app/events/${e.id}`} className={`flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-gold-pale/40 ${EVENT_KINDS[e.kind].cls}`}>
              <DateLeaf at={e.startsAt} className="ev-date-sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-serif text-[1.0625rem] leading-tight">{e.title}</span>
                <span className="mt-0.5 flex items-center gap-2 text-[0.75rem] text-mute">
                  <KindChip kind={e.kind} />
                  <span className="truncate">
                    {formatEventDay(e.startsAt)}, {formatEventTime(e.startsAt)}
                  </span>
                </span>
              </span>
              {e.mine && (
                <span className="ev-mine shrink-0" title={t.youreGoing}>
                  ✓
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
