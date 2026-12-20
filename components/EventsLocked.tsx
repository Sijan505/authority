import Link from "next/link";
import { LockIcon, NextEventTeaser } from "@/components/NextEventTeaser";
import { copy } from "@/content/copy";
import { db } from "@/lib/db";
import { EVENT_KINDS, type EventKindKey, dateBadge, formatEventDayLong, formatEventTime } from "@/lib/events";

/**
 * What members without a paid membership see in place of events: the next one as a locked card,
 * the few after it as locked rows, and the way to a membership.
 */
export async function EventsLocked() {
  const t = copy.events.locked;
  const now = new Date();
  const coming = await db.event.findMany({
    where: {
      published: true,
      OR: [{ startsAt: { gte: now } }, { endsAt: { gte: now } }],
    },
    orderBy: { startsAt: "asc" },
    take: 4,
    select: { id: true, kind: true, title: true, startsAt: true },
  });
  const later = coming.slice(1);
  return (
    <div className="mx-auto max-w-xl space-y-5 px-5 pt-6 pb-12">
      <div>
        <p className="ed-kicker">{t.kicker}</p>
        <h1 className="mt-2 font-serif text-[1.875rem] leading-tight">{t.heading}</h1>
        <p className="mt-2 text-mute">{t.body}</p>
      </div>
      {coming.length > 0 && <NextEventTeaser cta={later.length === 0} />}
      {coming.length === 0 && (
        <Link href="/dashboard/membership" className="lk-cta">
          {t.cta}
        </Link>
      )}
      {later.length > 0 && <LockedEventRows events={later} />}
    </div>
  );
}

type RowEvent = {
  id: string;
  kind: EventKindKey;
  title: string;
  startsAt: Date;
};

/** Later events as compact locked rows, then the way to a membership. */
export function LockedEventRows({ events: later }: { events: RowEvent[] }) {
  const t = copy.events.locked;
  return (
    <div>
      <ul className="lk-rows">
        {later.map((e) => {
          const b = dateBadge(e.startsAt);
          return (
            <li key={e.id} className="lk-row">
              <div className="lk-dt" aria-hidden="true">
                <span>{b.month}</span>
                <b>{b.day}</b>
              </div>
              <div className="lk-row-tx">
                <b>{e.title}</b>
                <span className="sr-only">{formatEventDayLong(e.startsAt)}</span>
                <p>
                  {EVENT_KINDS[e.kind].label} · {formatEventTime(e.startsAt)} · {t.rowLocked}
                </p>
              </div>
              <span className="lk-row-lock">
                <LockIcon />
              </span>
            </li>
          );
        })}
      </ul>
      <Link href="/dashboard/membership" className="lk-cta">
        {t.cta}
      </Link>
      <p className="lk-cta2">{t.more}</p>
    </div>
  );
}
