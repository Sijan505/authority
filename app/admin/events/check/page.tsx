import Link from "next/link";
import { checkInTicket } from "@/app/actions/events";
import { Avatar } from "@/components/Avatar";
import { copy } from "@/content/copy";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { EVENT_KINDS, formatEventDay, formatEventTime, formatEventTimes } from "@/lib/events";
import { photoUrl } from "@/lib/photo";
import { normalizeTicketCode } from "@/lib/tickets";

export const metadata = { title: "Ticket check-in" };

/** The page a ticket's QR opens: shows whose ticket it is and checks it in, once. */
export default async function CheckIn({ searchParams }: PageProps<"/admin/events/check">) {
  await requireAdmin();
  const t = copy.events.checkIn;
  const sp = await searchParams;
  const raw = typeof sp.code === "string" ? sp.code : "";
  const code = raw ? normalizeTicketCode(raw) : "";
  const ticket = code
    ? await db.eventTicket.findUnique({
        where: { code },
        include: {
          user: { select: { id: true, name: true, username: true, image: true, photoUpdatedAt: true, city: true } },
          usedBy: { select: { name: true } },
          event: { select: { id: true, title: true, kind: true, venue: true, startsAt: true, endsAt: true, published: true } },
        },
      })
    : null;
  const over = ticket ? (ticket.event.endsAt ?? ticket.event.startsAt) < new Date() : false;

  return (
    <div className="mx-auto max-w-lg">
      <p className="pay-eyebrow">
        <Link href="/admin/events">Events</Link>
      </p>
      <h1 className="mt-1">{t.title}</h1>
      <p className="mt-1 text-mute">{t.intro}</p>

      <form method="get" className="mt-5 flex gap-2">
        <label className="sr-only" htmlFor="code">
          {t.code}
        </label>
        <input id="code" name="code" defaultValue={code} placeholder="AUTH-DIN-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" className="min-w-0 flex-1 font-mono uppercase" />
        <button className="btn btn-alt">{t.find}</button>
      </form>

      {code && !ticket && <p className="mt-5 rounded-xl border border-error/30 bg-error/5 p-4 text-error">{t.notFound}</p>}

      {ticket && (
        <section className="ed-card mt-5 p-5">
          <div className="flex items-center gap-4">
            <Avatar name={ticket.user.name} image={photoUrl(ticket.user)} size={56} />
            <div className="min-w-0">
              <p className="text-[1.25rem] font-semibold">
                <Link href={`/admin/members/${ticket.user.id}`}>{ticket.user.name ?? ticket.user.username}</Link>
              </p>
              <p className="text-mute">{[ticket.user.username && `@${ticket.user.username}`, ticket.user.city].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          <p className="mt-4 font-serif text-[1.125rem]">{ticket.event.title}</p>
          <p className="text-[0.875rem] text-mute">
            {EVENT_KINDS[ticket.event.kind].label} · {ticket.event.venue} · {formatEventDay(ticket.event.startsAt)} · {formatEventTimes(ticket.event.startsAt, ticket.event.endsAt)}
          </p>
          <p className="mt-1 font-mono text-[0.8125rem] tracking-widest">{ticket.code}</p>

          <div className="mt-5">
            {sp.done && ticket.usedAt ? (
              <p className="rounded-xl bg-[#3d6b3a]/10 p-4 font-semibold text-[#3d6b3a]">✓ {t.done}</p>
            ) : ticket.usedAt ? (
              <p className="rounded-xl border border-error/30 bg-error/5 p-4 font-semibold text-error">
                {t.used(`${formatEventDay(ticket.usedAt)}, ${formatEventTime(ticket.usedAt)}`, ticket.usedBy?.name ?? "")}
              </p>
            ) : !ticket.event.published || over ? (
              <p className="rounded-xl border border-error/30 bg-error/5 p-4 text-error">{over ? t.ended : t.wrongEvent}</p>
            ) : (
              <>
                <p className="mb-3 font-semibold text-[#3d6b3a]">{t.valid}</p>
                <form action={checkInTicket}>
                  <input type="hidden" name="code" value={ticket.code} />
                  <button className="btn w-full">{t.checkIn}</button>
                </form>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
