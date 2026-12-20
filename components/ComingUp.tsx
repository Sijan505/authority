import Link from "next/link";
import { EventStartsIn } from "@/components/EventCountdown";
import type { EventSummary } from "@/components/events";
import { copy } from "@/content/copy";
import { EVENT_KINDS, dateBadge, formatEventTime } from "@/lib/events";
import "./event-design.css";

const t = copy.events;

/**
 * Home's "Coming up": a strip of the next events, each a card with a date band, where and when,
 * and how long until it starts, then a card for the rest of the calendar. Below, the ticket for
 * the next event the member is going to. Pass up to three events, soonest first.
 */
export function ComingUp({ events }: { events: EventSummary[] }) {
  if (!events.length) {
    return (
      <div className="ed-card p-6 text-center">
        <p className="text-mute">{t.noUpcoming}</p>
        <Link href="/app/events" className="link mt-2 inline-block text-sm">
          {t.seeAll} →
        </Link>
      </div>
    );
  }
  const s = t.strip;
  const mine = events.find((e) => e.mine);
  return (
    <>
      <div className="cs-strip">
        {events.map((e) => {
          const b = dateBadge(e.startsAt);
          return (
            <Link key={e.id} href={`/app/events/${e.id}`} className="cs-card ed-lift">
              <div className={`cs-band ${EVENT_KINDS[e.kind].cls}`}>
                <span className="cs-chip">{EVENT_KINDS[e.kind].label}</span>
                <span className="cs-date" aria-hidden="true">
                  <b>{b.day}</b>
                  <span>{b.month}</span>
                </span>
              </div>
              <div className="cs-body">
                <h3>{e.title}</h3>
                <p>
                  {e.venue} · {formatEventTime(e.startsAt)}
                </p>
                <div className="cs-foot">
                  {e.mine ? <span className="cs-going">{s.going}</span> : <span>{t.details} →</span>}
                  <EventStartsIn startsAt={e.startsAt.toISOString()} endsAt={e.endsAt?.toISOString() ?? null} />
                </div>
              </div>
            </Link>
          );
        })}
        <Link href="/app/events" className="cs-more ed-lift">
          <b>{s.moreTitle}</b>
          <p>{s.moreBody}</p>
          <span className="cs-pill">{s.seeAll}</span>
        </Link>
      </div>

      {mine && (
        <>
          <div className="cs-sec">
            <h3>{s.rsvps}</h3>
            <Link href="/app/events">{s.all}</Link>
          </div>
          <Link href={`/app/events/${mine.id}/ticket`} className="cs-tix ed-lift">
            <h4>🎟 {s.ticketTitle}</h4>
            <p>{s.ticketBody(mine.title)}</p>
          </Link>
        </>
      )}
    </>
  );
}
