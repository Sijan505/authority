import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { DateLeaf, KindChip } from "@/components/events";
import { EventRsvp } from "@/components/EventRsvp";
import { MembersLocked } from "@/components/MembersLocked";
import { Reviews } from "@/components/Reviews";
import { RatingSummary } from "@/components/Stars";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { EVENT_KINDS, formatEventDayLong, formatEventTimes } from "@/lib/events";
import { photoUrl } from "@/lib/photo";
import { loadReviews } from "@/lib/reviews";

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
  if (viewer.plan !== "PRO" && !admin) {
    return (
      <main>
        <AppHeader label={t.title} />
        <MembersLocked signedIn={!!viewer} admin={false} callbackUrl={`/app/events/${id}`} />
      </main>
    );
  }
  const me = viewer.user.id;

  const event = await db.event.findFirst({
    where: { id, ...(admin ? {} : { published: true }) },
    include: { _count: { select: { rsvps: true } }, rsvps: { where: { userId: me }, select: { userId: true } } },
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
  // Reviews open once the event is over, for the members who said they were going.
  const reviews = over ? await loadReviews("event", event.id, me) : null;

  return (
    <main className={kind.cls}>
      <AppHeader label={t.title} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-12">
        <Link href="/app/events" className="text-[0.875rem] text-mute hover:text-ink">
          ‹ {t.back}
        </Link>

        <article className="ev-detail ed-card mt-3 overflow-hidden">
          <div className="ev-band" aria-hidden="true" />
          <div className="p-5">
            <div className="flex items-start gap-4">
              <DateLeaf at={event.startsAt} />
              <div className="min-w-0 flex-1">
                <KindChip kind={event.kind} />
                <h1 className="mt-1.5 font-serif text-[1.875rem] leading-tight">{event.title}</h1>
                {!event.published && <p className="mt-1 text-[0.8125rem] text-error">Draft: members can&apos;t see this yet.</p>}
                {reviews && <RatingSummary average={reviews.average} count={reviews.count} className="mt-2" />}
              </div>
            </div>

            <dl className="ev-facts mt-5">
              <div>
                <dt>{t.when}</dt>
                <dd>
                  {formatEventDayLong(event.startsAt)}
                  <br />
                  <span className="text-mute">{formatEventTimes(event.startsAt, event.endsAt)}</span>
                </dd>
              </div>
              <div>
                <dt>{t.where}</dt>
                <dd>{where}</dd>
              </div>
            </dl>

            {event.description && <p className="mt-5 whitespace-pre-line text-[1rem] leading-relaxed">{event.description}</p>}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[0.875rem]">
              <span>{mine ? `✓ ${t.youreGoing}` : t.goingCount(going)}</span>
              {event.capacity !== null && !over && <span className="text-mute">{full ? t.fullShort : t.placesLeft(event.capacity - going)}</span>}
            </div>

            {friendsGoing.length > 0 && (
              <div className="mt-4">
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

            <div className="mt-6 space-y-3">
              {event.published && <EventRsvp eventId={event.id} going={mine} full={full} over={over} />}
              {event.published && !over && (
                <Link href={`/app/events/${event.id}/ticket`} className="btn btn-alt w-full !rounded-full">
                  🎟 {t.ticket.open}
                </Link>
              )}
              {admin && (
                <p className="text-[0.8125rem] text-mute">
                  <Link href={`/admin/events/${event.id}`} className="link">
                    {t.manage}
                  </Link>
                </p>
              )}
              {!over && (
                <a href={`/api/events/${event.id}/ics`} className="btn btn-alt w-full !rounded-full" download>
                  <svg viewBox="0 0 24 24" className="mr-2 h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4.5M15.5 4v4.5M12 13v4M10 15h4" />
                  </svg>
                  {t.addToCalendar}
                </a>
              )}
            </div>
          </div>
        </article>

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
