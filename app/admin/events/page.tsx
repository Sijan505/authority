import Link from "next/link";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { RatingSummary } from "@/components/Stars";
import { EVENT_KINDS, dateBadge, formatEventDay, formatEventTimes } from "@/lib/events";
import { eventRatings } from "@/lib/reviews";

type View = "upcoming" | "drafts" | "past";
const views: { value: View; label: string; note: string }[] = [
  { value: "upcoming", label: "Upcoming", note: "Published and still to come" },
  { value: "drafts", label: "Drafts", note: "Not shown to members yet" },
  { value: "past", label: "Past", note: "Already happened" },
];

/** Dinners, launches and meet-ups on the members' calendar. */
export default async function AdminEvents({ searchParams }: PageProps<"/admin/events">) {
  await requireAdmin();
  const sp = await searchParams;
  const show: View = views.some((v) => v.value === sp.show) ? (sp.show as View) : "upcoming";
  const now = new Date();

  const all = await db.event.findMany({ orderBy: { startsAt: "asc" }, include: { _count: { select: { rsvps: true } } } });
  const over = (e: (typeof all)[number]) => (e.endsAt ?? e.startsAt) < now;
  const groups: Record<View, typeof all> = {
    upcoming: all.filter((e) => e.published && !over(e)),
    drafts: all.filter((e) => !e.published && !over(e)),
    past: all.filter(over).reverse(),
  };
  const events = groups[show];
  const ratings = await eventRatings(events.filter(over).map((e) => e.id));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">Members&apos; calendar</p>
          <h1 className="mt-1">Events</h1>
          <p className="mt-1 text-mute">Dinners, launches and meet-ups members see under Connect → Events, and say they&apos;re going to.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/events/check" className="btn btn-sm btn-alt">
            Check in tickets
          </Link>
          <Link href="/admin/events/new" className="btn btn-sm inline-flex gap-2">
            <svg aria-hidden viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M10 4v12M4 10h12" />
            </svg>
            New event
          </Link>
        </div>
      </div>

      <ul className="mt-6 grid gap-3 sm:grid-cols-3">
        {views.map((v) => (
          <li key={v.value}>
            <Link href={`/admin/events${v.value === "upcoming" ? "" : `?show=${v.value}`}`} className={`card adm-tile ${show === v.value ? "adm-tile-on" : ""}`} aria-current={show === v.value ? "page" : undefined}>
              <span className="pay-eyebrow">{v.label}</span>
              <span className="mt-2 block text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{groups[v.value].length}</span>
              <span className="mt-2 block text-sm text-mute">{v.note}</span>
            </Link>
          </li>
        ))}
      </ul>

      {events.length === 0 ? (
        <p className="card mt-6 text-center text-mute">
          {show === "upcoming" ? "No upcoming events. Add a dinner, launch or meet-up." : show === "drafts" ? "No drafts." : "No past events yet."}
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {events.map((e) => {
            const b = dateBadge(e.startsAt);
            const kind = EVENT_KINDS[e.kind];
            return (
              <li key={e.id}>
                <Link href={`/admin/events/${e.id}`} className={`card ev-admin-row ${kind.cls}`}>
                  <span className="ev-date" aria-hidden="true">
                    <span className="ev-date-m">{b.month}</span>
                    <span className="ev-date-d">{b.day}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="ev-chip">{kind.label}</span>
                      {!e.published && <span className="pay-status adm-badge-mute">Draft</span>}
                    </span>
                    <span className="mt-1 block truncate text-[1.0625rem] font-medium text-ink">{e.title}</span>
                    <span className="block truncate text-sm text-mute">
                      {formatEventDay(e.startsAt)} · {formatEventTimes(e.startsAt, e.endsAt)} · {[e.venue, e.city].filter(Boolean).join(", ")}
                    </span>
                    {ratings.has(e.id) && <RatingSummary average={ratings.get(e.id)!.average} count={ratings.get(e.id)!.count} className="mt-1" />}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[1.25rem] font-semibold tabular-nums text-ink">
                      {e._count.rsvps}
                      {e.capacity ? <span className="text-sm font-normal text-mute"> / {e.capacity}</span> : null}
                    </span>
                    <span className="block text-xs text-mute">going</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
