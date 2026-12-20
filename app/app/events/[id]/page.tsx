import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { EventStartsIn } from "@/components/EventCountdown";
import { EventCantMake, EventGoingButton } from "@/components/EventRsvp";
import { ProfileShare } from "@/components/ProfileShare";
import { EventPlace, type EventPlaceInfo } from "@/components/EventPlace";
import { placePhotoUrl } from "@/lib/places/service";
import { EventsLocked } from "@/components/EventsLocked";
import { Reviews } from "@/components/Reviews";
import { RatingSummary } from "@/components/Stars";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { EVENT_KINDS, dateBadge, formatEventDay, formatEventTimes } from "@/lib/events";
import { photoUrl } from "@/lib/photo";
import { canSeeEvents } from "@/lib/events-server";
import { loadReviews } from "@/lib/reviews";
import "@/components/event-design.css";

export const metadata = { title: "Event" };

/**
 * One event: when and where, the details, how many are going (and which of your connections),
 * "I'm going", and Add to calendar. Admins also get a link to manage it.
 */
export default async function EventPage({ params }: PageProps<"/app/events/[id]">) {
  const { id } = await params;
  const viewer = await requireAppAccess();
  const t = copy.events;
  const admin = viewer.isAdmin;
  if (!(await canSeeEvents(viewer))) {
    return (
      <main>
        <AppHeader label={t.title} />
        <EventsLocked />
      </main>
    );
  }
  const me = viewer.user.id;

  const event = await db.event.findFirst({
    where: { id, ...(admin ? {} : { published: true }) },
    include: {
      _count: { select: { rsvps: true } },
      rsvps: { where: { userId: me }, select: { userId: true } },
      place: {
        select: {
          osmId: true, section: true, name: true, city: true, typeLabel: true, address: true, phone: true, website: true, openingHours: true,
          lat: true, lng: true, authorityNote: true, description: true, highlights: true, addedById: true, isHidden: true, deletedAt: true, status: true,
          photos: { orderBy: [{ position: "asc" }, { createdAt: "asc" }], take: 1, select: { id: true } },
        },
      },
    },
  });
  if (!event) notFound();

  // Only your connections are named; everyone else is a number (profiles are for connections).
  const connections = await db.connection.findMany({ where: { status: "ACCEPTED", OR: [{ requesterId: me }, { addresseeId: me }] }, select: { requesterId: true, addresseeId: true } });
  const friendIds = connections.map((c) => (c.requesterId === me ? c.addresseeId : c.requesterId));
  const friendsGoing = friendIds.length
    ? await db.eventRsvp.findMany({
        where: { eventId: id, userId: { in: friendIds } },
        take: 12,
        select: { user: { select: { id: true, name: true, image: true, photoUpdatedAt: true } } },
      })
    : [];

  const kind = EVENT_KINDS[event.kind];
  const going = event._count.rsvps;
  const mine = event.rsvps.length > 0;
  const over = (event.endsAt ?? event.startsAt) < new Date();
  const full = event.capacity !== null && going >= event.capacity;
  const where = [event.venue, event.city].filter(Boolean).join(", ");
  // The place it's held at, when it's one of ours and still listed.
  const pl = event.place && !event.place.isHidden && !event.place.deletedAt && event.place.status === "published" ? event.place : null;
  const place: EventPlaceInfo | null = pl
    ? { ...pl, hasPage: !!pl.addedById, photo: pl.photos[0] ? placePhotoUrl(pl.photos[0].id) : null }
    : null;
  // Reviews open once the event is over, for the members who said they were going.
  const reviews = over ? await loadReviews("event", event.id, me) : null;

  const badge = dateBadge(event.startsAt);
  const p = t.page;
  const seats = event.capacity === null ? p.seatsOpen : full ? t.fullShort : p.seatsLeft(event.capacity - going, event.capacity);

  return (
    <main className={kind.cls}>
      <AppHeader label={t.title} />
      <div className="mx-auto max-w-xl space-y-4 px-5 pt-4 pb-12">
        <div className="flex items-center justify-between">
          <Link href="/app/events" className="text-[1.25rem] leading-none text-ink" aria-label={t.back}>
            ‹
          </Link>
          {event.published && <ProfileShare path={`/app/events/${event.id}`} title={event.title} label={p.share} copied={p.copied} className="text-[0.8125rem] font-bold text-tika" />}
        </div>

        {/* The ticket: date and title, a tear line, then where, seats and your place. */}
        <article className="et-ticket">
          <div className="et-head">
            <div className="et-cal" aria-hidden="true">
              <div className="et-cal-m">{badge.month}</div>
              <div className="et-cal-d">{badge.day}</div>
            </div>
            <div className="min-w-0">
              <h1>{event.title}</h1>
              <p>
                {kind.label} · {formatEventDay(event.startsAt)} · {formatEventTimes(event.startsAt, event.endsAt)}
              </p>
              {!event.published && <p className="!text-error">Draft: members can&apos;t see this yet.</p>}
              {reviews && <RatingSummary average={reviews.average} count={reviews.count} className="mt-1.5" />}
            </div>
          </div>
          <div className="et-cut" aria-hidden="true" />
          <div className="et-stub">
            <div>
              <small>{t.where}</small>
              <b>{where}</b>
            </div>
            <div>
              <small>{p.seats}</small>
              <b>{seats}</b>
            </div>
            <div className="et-status">
              {over ? (
                <b>{p.ended}</b>
              ) : mine ? (
                <>
                  <b>{p.confirmed}</b>
                  <span className="et-ok">{p.going}</span>
                </>
              ) : event.published ? (
                <>
                  <b>{p.savePlace}</b>
                  <EventGoingButton eventId={event.id} going={false} full={full} over={over} />
                </>
              ) : (
                <b>{t.goingCount(going)}</b>
              )}
            </div>
          </div>
        </article>

        {event.description && <p className="text-[0.875rem] leading-relaxed whitespace-pre-line text-ink/85">{event.description}</p>}

        {!over && (
          <div className="et-row">
            <EventStartsIn startsAt={event.startsAt.toISOString()} endsAt={event.endsAt?.toISOString() ?? null} prefix={`${t.startsIn} `} />
            {mine ? <EventCantMake eventId={event.id} label={p.cantMake} /> : <span>{t.goingCount(going)}</span>}
          </div>
        )}

        {event.published && !over && (
          <div className="et-actions">
            <Link href={`/app/events/${event.id}/ticket`} className="et-a1">
              🎟 {p.showTicket}
            </Link>
            <a href={`/api/events/${event.id}/ics`} className="et-a2" download>
              {t.addToCalendar}
            </a>
          </div>
        )}

        <EventPlace venue={event.venue} city={event.city} place={place} />

        {friendsGoing.length > 0 && (
          <div className="pt-2">
            <p className="ed-kicker">{t.friendsGoing}</p>
            <ul className="mt-2 flex flex-wrap gap-3">
              {friendsGoing.map(({ user }) => (
                <li key={user.id}>
                  <Link href={`/app/members/${user.id}`} className="flex w-14 flex-col items-center gap-1 text-center">
                    <Avatar name={user.name} image={photoUrl(user)} size={44} />
                    <span className="w-full truncate text-[0.6875rem] text-mute">{(user.name ?? "").split(" ")[0]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {admin && (
          <p className="text-[0.8125rem] text-mute">
            <Link href={`/admin/events/${event.id}`} className="link">
              {t.manage}
            </Link>
          </p>
        )}

        {reviews && event.published && (
          <Reviews
            kind="event"
            targetId={event.id}
            summary={reviews}
            viewerId={me}
            isAdmin={admin}
            canReview={mine}
            cantReviewNote={admin ? undefined : copy.reviews.eventNotGoing}
          />
        )}
        {!over && event.published && <p className="mt-6 text-center text-[0.8125rem] text-mute">{copy.reviews.eventSoon}</p>}
      </div>
    </main>
  );
}
