import Link from "next/link";
import { EventCountdownCells } from "@/components/EventCountdown";
import { copy } from "@/content/copy";
import { db } from "@/lib/db";
import { EVENT_KINDS, type EventKindKey, dateBadge, formatEventDayLong } from "@/lib/events";
import "./locked-event.css";

export function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/**
 * For accounts without a membership: the next members' event as a locked card in the house palette. The date,
 * kind, title and a few lines of the description show; time, place and the ticket stay for members.
 * Nothing when no event is coming.
 */
export async function NextEventTeaser({ cta = true, className = "" }: { cta?: boolean; className?: string }) {
  const now = new Date();
  const event = await db.event.findFirst({
    where: {
      published: true,
      OR: [{ startsAt: { gte: now } }, { endsAt: { gte: now } }],
    },
    orderBy: { startsAt: "asc" },
    select: { kind: true, title: true, description: true, startsAt: true, endsAt: true },
  });
  if (!event) return null;
  return <LockedEventCard event={event} cta={cta} className={className} />;
}

type LockedEvent = {
  kind: EventKindKey;
  title: string;
  description: string;
  startsAt: Date;
  endsAt?: Date | null;
};

/** The locked card itself, for one event. */
export function LockedEventCard({ event, cta = true, className = "" }: { event: LockedEvent; cta?: boolean; className?: string }) {
  const t = copy.events.teaser;
  const b = dateBadge(event.startsAt);
  return (
    <section aria-label={t.kicker} className={`lk-card ${className}`}>
      <div className="lk-art">
        <span className="lk-tag">{t.kicker}</span>
        <span className="lk-badge">
          <LockIcon />
        </span>
      </div>
      <div className="lk-body">
        <div className="lk-date">
          <div className="lk-dt" aria-hidden="true">
            <span>{b.month}</span>
            <b>{b.day}</b>
          </div>
          <div className="lk-dt2">
            <b>{formatEventDayLong(event.startsAt)}</b>
            {EVENT_KINDS[event.kind].label}
          </div>
        </div>
        <h3>{event.title}</h3>
        {event.description.trim() && <p className="lk-teaser">{event.description}</p>}
        <EventCountdownCells startsAt={event.startsAt.toISOString()} endsAt={event.endsAt?.toISOString() ?? null} />
        <div className="lk-masks">
          {[t.time, t.place].map((label) => (
            <div key={label} className="lk-mask">
              <small>{label}</small>
              <span className="sr-only">{t.membersOnly}</span>
              <i aria-hidden="true" />
              <i aria-hidden="true" />
            </div>
          ))}
        </div>
        <div className="lk-why">
          <LockIcon />
          <p>{t.locked}</p>
        </div>
        {cta && (
          <Link href="/dashboard/membership" className="lk-cta">
            {t.cta}
          </Link>
        )}
      </div>
    </section>
  );
}
