import Link from "next/link";
import { EventCountdown } from "@/components/EventCountdown";
import { EventRow, KindChip, type EventSummary } from "@/components/events";
import { copy } from "@/content/copy";
import { EVENT_KINDS, formatEventDayLong, formatEventTimes } from "@/lib/events";
import "./coming-up.css";

const t = copy.events;

/**
 * Home's "Coming up": the next event from the members' calendar as a highlighted card with a
 * live countdown, then the two after it. Pass up to three events, soonest first.
 */
export function ComingUp({ events }: { events: EventSummary[] }) {
  const [next, ...rest] = events;
  if (!next) {
    return (
      <div className="ed-card p-6 text-center">
        <p className="text-mute">{t.noUpcoming}</p>
        <Link href="/app/events" className="link mt-2 inline-block text-sm">
          {t.seeAll} →
        </Link>
      </div>
    );
  }
  const full = next.capacity !== null && next.going >= next.capacity && !next.mine;
  return (
    <>
      <Link href={`/app/events/${next.id}`} className={`cu-card ed-lift ${EVENT_KINDS[next.kind].cls}`}>
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="cu-eyebrow">{t.nextUp}</span>
          <KindChip kind={next.kind} />
          {next.mine && <span className="ev-mine">✓ {t.youreGoing}</span>}
          {full && <span className="ev-full">{t.fullShort}</span>}
        </span>
        <span className="mt-2 block font-serif text-[1.75rem] leading-tight font-light">{next.title}</span>
        <span className="mt-1 block text-[0.875rem] text-mute">
          {formatEventDayLong(next.startsAt)} · {formatEventTimes(next.startsAt, next.endsAt)}
        </span>
        <span className="block text-[0.875rem] text-mute">{[next.venue, next.city].filter(Boolean).join(", ")}</span>
        <span className="mt-4 block">
          <EventCountdown startsAt={next.startsAt.toISOString()} endsAt={next.endsAt?.toISOString() ?? null} />
        </span>
        <span className="mt-4 flex items-center justify-between gap-3 text-[0.8125rem]">
          <span className="text-mute">{t.goingCount(next.going)}</span>
          <span className="font-semibold tracking-[0.14em] text-tika uppercase">{t.details} →</span>
        </span>
      </Link>
      {rest.length > 0 && (
        <>
          <p className="cu-eyebrow mt-5 mb-2">{t.alsoComing}</p>
          <ul className="space-y-3">
            {rest.map((e) => (
              <EventRow key={e.id} e={e} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}
