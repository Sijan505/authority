import type { Metadata } from "next";
import { checkInTicket } from "@/app/actions/events";
import { Avatar } from "@/components/Avatar";
import { LOGO_PATH } from "@/components/Decor";
import { DateLeaf, KindChip } from "@/components/events";
import { copy } from "@/content/copy";
import { getViewer } from "@/lib/access";
import { db } from "@/lib/db";
import { EVENT_KINDS, formatEventDay, formatEventDayLong, formatEventTime, formatEventTimes } from "@/lib/events";
import { normalizeTicketCode } from "@/lib/tickets";

export const metadata: Metadata = { title: "Event ticket", robots: { index: false, follow: false } };

/**
 * Opened by scanning an event ticket's QR, by staff at the partner venue or by the member: whose
 * ticket it is (with their photo), whether it is good for entry, the partner venue and the event,
 * and a thank-you from Authority. A signed-in admin checks it in here. The code is long and
 * random, and the page is never indexed.
 */
export default async function TicketScanPage({ params, searchParams }: PageProps<"/ticket/[code]">) {
  const code = normalizeTicketCode(decodeURIComponent((await params).code)).slice(0, 40);
  const sp = await searchParams;
  const t = copy.events.scan;
  const [ticket, viewer] = await Promise.all([
    db.eventTicket.findUnique({
      where: { code },
      include: {
        user: { select: { id: true, name: true, image: true, photoUpdatedAt: true, field: { select: { name: true } } } },
        event: { select: { kind: true, title: true, description: true, venue: true, city: true, startsAt: true, endsAt: true, published: true } },
      },
    }),
    getViewer(),
  ]);
  const now = new Date();
  const logo = (
    <>
      <svg viewBox="0 0 48 48" className="mx-auto h-10 w-10 text-tika" fill="none" aria-hidden="true">
        <path d={LOGO_PATH} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <p className="mt-3 text-center text-xs tracking-[0.3em] text-mute uppercase">{t.label}</p>
    </>
  );

  if (!ticket) {
    return (
      <main className="grid min-h-[calc(100svh-8rem)] place-items-center px-5 py-12">
        <div className="w-full max-w-sm text-center">
          {logo}
          <p className="mt-8 border border-ink p-6">{t.unknown}</p>
        </div>
      </main>
    );
  }

  const { event, user } = ticket;
  const over = (event.endsAt ?? event.startsAt) < now;
  const state = ticket.usedAt ? "used" : !event.published ? "closed" : over ? "ended" : "valid";
  // Just checked in here by an admin: a welcome, not a warning.
  const justIn = !!sp.done && !!ticket.usedAt;
  const good = state === "valid" || justIn;
  const photo = user.photoUpdatedAt ? `/api/photo/${user.id}?v=${user.photoUpdatedAt.getTime()}&ticket=${encodeURIComponent(code)}` : (user.image ?? null);
  const first = (user.name ?? "").split(" ")[0];
  const place = [event.venue, event.city].filter(Boolean).join(", ");
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
  const admin = !!viewer?.isAdmin && !viewer.suspended;

  return (
    <main className="px-5 py-10">
      <div className="mx-auto w-full max-w-md">
        {logo}

        {/* Who, and whether they're in. */}
        <section className={`mt-7 rounded-[24px] border-2 p-6 text-center ${good ? "border-gold bg-paper/60" : "border-ink/25"}`}>
          <div className="flex justify-center">
            <Avatar name={user.name} image={photo} size={104} />
          </div>
          <h1 className="mt-4 font-serif text-[1.875rem] leading-tight font-light">{user.name}</h1>
          {user.field && <p className="mt-1 text-mute">{user.field.name}</p>}
          <p className={`mt-5 inline-block px-4 py-2 text-sm font-semibold tracking-[0.16em] uppercase ${good ? "bg-ink text-gold" : "border border-error text-error"}`}>
            {state === "valid" && `✓ ${t.valid}`}
            {justIn && `✓ ${t.checkedIn}`}
            {state === "used" && !justIn && t.used(`${formatEventDay(ticket.usedAt!)}, ${formatEventTime(ticket.usedAt!)}`)}
            {state === "ended" && t.ended}
            {state === "closed" && t.unpublished}
          </p>
          <p className="mt-3 font-mono text-[0.8125rem] tracking-[0.16em] text-mute">{ticket.code}</p>

          {admin && state === "valid" && (
            <form action={checkInTicket} className="mt-5">
              <input type="hidden" name="code" value={ticket.code} />
              <input type="hidden" name="back" value="ticket" />
              <button className="btn w-full">{t.checkIn}</button>
              <p className="mt-2 text-[0.75rem] text-mute">{t.adminOnly}</p>
            </form>
          )}
        </section>

        {/* The partner venue and the event. */}
        <section className={`ed-card mt-5 overflow-hidden ${EVENT_KINDS[event.kind].cls}`}>
          <div className="ev-band" aria-hidden="true" />
          <div className="p-5">
            <p className="ed-kicker">{t.venue}</p>
            <p className="mt-1 font-serif text-[1.625rem] leading-tight">{event.venue}</p>
            {event.city && <p className="text-mute">{event.city}</p>}
            <a href={maps} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[0.9375rem] font-medium text-tika underline underline-offset-4">
              {t.directions} ↗
            </a>

            <div className="mt-5 flex items-start gap-4 border-t border-line pt-5">
              <DateLeaf at={event.startsAt} />
              <div className="min-w-0 flex-1">
                <KindChip kind={event.kind} />
                <p className="mt-1.5 font-serif text-[1.25rem] leading-tight">{event.title}</p>
                <p className="mt-1 text-[0.875rem] text-mute">
                  {formatEventDayLong(event.startsAt)} · {formatEventTimes(event.startsAt, event.endsAt)}
                </p>
              </div>
            </div>
            {event.description && <p className="mt-4 text-[0.9375rem] leading-relaxed whitespace-pre-line">{event.description}</p>}
          </div>
        </section>

        {/* A word from Authority. */}
        <section className="mt-5 rounded-[24px] bg-[#2e1209] p-6 text-[#f7f2e8]">
          <p className="text-xs tracking-[0.24em] text-[#e2b65a] uppercase">{t.thanksHeading}</p>
          <p className="mt-3 font-serif text-[1.1875rem] leading-snug">{t.thanks(first, event.venue)}</p>
          <p className="mt-3 text-[0.875rem] text-[#e9dcc0]/80">{t.venueThanks(event.venue)}</p>
          <p className="mt-4 font-serif text-[1rem] tracking-[0.3em] text-[#e2b65a]">AUTHORITY</p>
        </section>

        <p className="mt-6 text-center text-sm text-mute">{t.note}</p>
        <p className="mt-2 text-center text-xs text-mute">
          {t.checked} {now.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kathmandu" })}
        </p>
      </div>
    </main>
  );
}
