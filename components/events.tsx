import Link from "next/link";
import { copy } from "@/content/copy";
import { EVENT_KINDS, dateBadge, formatEventDay, formatEventTimes, type EventKindKey } from "@/lib/events";

const t = copy.events;

export type EventSummary = {
  id: string;
  kind: EventKindKey;
  title: string;
  venue: string;
  city: string;
  startsAt: Date;
  endsAt: Date | null;
  capacity: number | null;
  going: number;
  mine: boolean;
};

/** The date as a little calendar leaf: the month on a coloured band, the day under it. */
export function DateLeaf({ at, className = "" }: { at: Date; className?: string }) {
  const b = dateBadge(at);
  return (
    <span className={`ev-date ${className}`} aria-hidden="true">
      <span className="ev-date-m">{b.month}</span>
      <span className="ev-date-d">{b.day}</span>
    </span>
  );
}

export function KindChip({ kind }: { kind: EventKindKey }) {
  return <span className="ev-chip">{EVENT_KINDS[kind].label}</span>;
}

/** One event in a list: date leaf, kind, title, time and place, and who's going. */
export function EventRow({ e }: { e: EventSummary }) {
  const full = e.capacity !== null && e.going >= e.capacity && !e.mine;
  return (
    <li>
      <Link href={`/app/events/${e.id}`} className={`ev-row ed-card ed-lift ${EVENT_KINDS[e.kind].cls}`}>
        <DateLeaf at={e.startsAt} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <KindChip kind={e.kind} />
            {e.mine && <span className="ev-mine">✓ {t.youreGoing}</span>}
            {full && <span className="ev-full">{t.fullShort}</span>}
          </span>
          <span className="mt-1 block truncate font-serif text-[1.1875rem] leading-tight">{e.title}</span>
          <span className="mt-0.5 block truncate text-[0.8125rem] text-mute">
            {formatEventDay(e.startsAt)} · {formatEventTimes(e.startsAt, e.endsAt)}
          </span>
          <span className="block truncate text-[0.8125rem] text-mute">{[e.venue, e.city].filter(Boolean).join(", ")}</span>
        </span>
        <span className="text-mute" aria-hidden="true">
          ›
        </span>
      </Link>
    </li>
  );
}
