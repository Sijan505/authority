import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { MembersLocked } from "@/components/MembersLocked";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { EVENT_KINDS, formatEventDay, formatEventTimes } from "@/lib/events";
import { ensureTicket, ticketQrSvg } from "@/lib/tickets";
import "@/components/ticket.css";

export const metadata = { title: "Your ticket" };

/**
 * A member's ticket for one event: who it is for, when and where, and a QR code that opens the
 * admin check-in page. Members without a membership are shown the way to join instead.
 */
export default async function TicketPage({ params }: PageProps<"/app/events/[id]/ticket">) {
  const { id } = await params;
  const viewer = await requireAppAccess();
  const t = copy.events.ticket;
  if (viewer.plan !== "PRO" && !viewer.isAdmin) {
    return (
      <main>
        <AppHeader label={t.title} />
        <MembersLocked signedIn={!!viewer} admin={false} callbackUrl={`/app/events/${id}/ticket`} />
      </main>
    );
  }
  const me = viewer.user.id;
  const event = await db.event.findFirst({ where: { id, published: true }, include: { rsvps: { where: { userId: me }, select: { userId: true } } } });
  if (!event) notFound();

  const ticket = await ensureTicket(event.id, event.kind, me);
  const qr = await ticketQrSvg(ticket.code);
  const kind = EVENT_KINDS[event.kind];
  const over = (event.endsAt ?? event.startsAt) < new Date();
  const place = [event.venue, event.city].filter(Boolean).join(", ");
  const status = ticket.usedAt ? { text: t.used, cls: "tk-used" } : event.rsvps.length ? { text: t.going, cls: "tk-ok" } : { text: t.ready, cls: "tk-ok" };

  return (
    <main>
      <AppHeader label={t.title} />
      <div className="mx-auto max-w-md px-4 pt-4 pb-12">
        <Link href={`/app/events/${event.id}`} className="text-[0.875rem] text-mute hover:text-ink">
          ‹ {copy.events.ticket.eventPage}
        </Link>

        <article className="tk mt-3">
          <div className="tk-hero">
            <span className="tk-tag">{kind.label}</span>
            <h1>{event.title}</h1>
            <p>
              {event.venue} · {formatEventDay(event.startsAt)} · {formatEventTimes(event.startsAt, event.endsAt)}
            </p>
          </div>

          <dl className="tk-grid">
            <div>
              <dt>{t.member}</dt>
              <dd>{viewer.user.name ?? viewer.user.username ?? ""}</dd>
            </div>
            <div>
              <dt>{t.date}</dt>
              <dd>{formatEventDay(event.startsAt)}</dd>
            </div>
            <div>
              <dt>{t.time}</dt>
              <dd>{formatEventTimes(event.startsAt, event.endsAt)}</dd>
            </div>
            <div className="col-span-2">
              <dt>{t.place}</dt>
              <dd>{place}</dd>
            </div>
            <div>
              <dt>{t.status}</dt>
              <dd className={status.cls}>{status.text}</dd>
            </div>
          </dl>

          <div className="tk-perf" aria-hidden="true" />

          <div className="tk-stub">
            <div className={`tk-qr${over || ticket.usedAt ? " is-void" : ""}`} role="img" aria-label={`QR code for ticket ${ticket.code}`} dangerouslySetInnerHTML={{ __html: qr }} />
            <div className="tk-code">{ticket.code}</div>
            <p className="tk-hint">{over ? t.over : t.hint}</p>
          </div>
        </article>

        <div className="tk-actions">
          {!over && (
            <a href={`/api/events/${event.id}/ics`} className="tk-a1" download>
              {t.addToCalendar}
            </a>
          )}
          <Link href={`/app/events/${event.id}`} className="tk-a2">
            {t.eventPage}
          </Link>
        </div>
      </div>
    </main>
  );
}
