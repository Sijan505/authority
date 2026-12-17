import Link from "next/link";
import { BarIcon, ConnectHeader, SectionHead, barIconClass, sectionLinkClass } from "@/components/ConnectHeader";
import { EventGoingButton } from "@/components/EventRsvp";
import { MembersLocked } from "@/components/MembersLocked";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { eventSummaries, upcomingEvents } from "@/lib/events-server";
import {
  EVENT_KINDS,
  eventKindKeys,
  formatEventDayLong,
  formatEventTime,
  formatMonth,
  kindFromSlug,
  monthGrid,
  monthKey,
  monthRange,
  nepalDayKey,
  parseMonth,
  shiftMonth,
} from "@/lib/events";

export const metadata = { title: "Events" };

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PLUS = "M12 5v14M5 12h14";

/**
 * The members' calendar, under Connect: kinds to filter by, a month view with a coloured dot for
 * each dinner, launch or meet-up, and the events of the chosen day or month, grouped by day. Members and admins.
 */
export default async function EventsPage({ searchParams }: PageProps<"/app/events">) {
  const viewer = await requireAppAccess();
  const t = copy.events;
  const admin = viewer.isAdmin;
  if (viewer.plan !== "PRO" && !admin) {
    return (
      <main>
        <ConnectHeader title={t.title} active="events" />
        <MembersLocked signedIn={!!viewer} admin={false} callbackUrl="/app/events" />
      </main>
    );
  }

  const sp = await searchParams;
  const me = viewer.user.id;
  const { year, month } = parseMonth(sp.month);
  const kind = kindFromSlug(sp.kind);
  const todayKey = nepalDayKey(new Date());
  const nowMonth = todayKey.slice(0, 7);
  const thisMonth = monthKey(year, month);
  const day = typeof sp.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) && sp.day.startsWith(thisMonth) ? sp.day : null;
  const { from, to } = monthRange(year, month);
  const kindWhere = kind ? { kind } : {};

  const [monthEvents, next] = await Promise.all([
    eventSummaries({ startsAt: { gte: from, lt: to }, ...kindWhere }, me),
    upcomingEvents(me, 1),
  ]);
  const now = new Date();
  const byDay = new Map<string, typeof monthEvents>();
  for (const e of monthEvents) {
    const k = nepalDayKey(e.startsAt);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  const listed = day ? (byDay.get(day) ?? []) : monthEvents;
  const featured = next[0];
  // The listed events, one group per day.
  const groups: { key: string; events: typeof listed }[] = [];
  for (const e of listed) {
    const k = nepalDayKey(e.startsAt);
    const g = groups.at(-1);
    if (g?.key === k) g.events.push(e);
    else groups.push({ key: k, events: [e] });
  }

  const link = (change: { month?: string; day?: string | null; kind?: string | null }) => {
    const q = new URLSearchParams();
    const m = change.month ?? thisMonth;
    const d = change.day === undefined ? day : change.day;
    const k = change.kind === undefined ? (kind ? EVENT_KINDS[kind].slug : null) : change.kind;
    if (m !== nowMonth) q.set("month", m);
    if (d) q.set("day", d);
    if (k) q.set("kind", k);
    const s = q.toString();
    return `/app/events${s ? `?${s}` : ""}`;
  };
  const chip = (on: boolean) =>
    `inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] whitespace-nowrap transition-colors ${on ? "bg-ink text-ivory" : "bg-paper text-ink/85 shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-gold-pale/40"}`;
  const outline = "inline-flex h-8 items-center rounded-[9px] px-3.5 text-[0.8125rem] font-semibold whitespace-nowrap text-ink bg-gold-pale/70";

  return (
    <main className="pb-12">
      <ConnectHeader
        title={t.title}
        active="events"
        userId={me}
        action={
          admin ? (
            <Link href="/admin/events" className={barIconClass}>
              <BarIcon d={PLUS} label={t.manage} />
            </Link>
          ) : undefined
        }
      />

      <div className="mx-auto max-w-xl px-4">
        {/* Filter by kind. */}
        <nav aria-label="Kind of event" className="swipe-rail -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-0.5">
          <Link href={link({ kind: null, day: null })} aria-current={kind ? undefined : "page"} className={chip(!kind)}>
            {t.all}
          </Link>
          {eventKindKeys.map((k) => (
            <Link
              key={k}
              href={link({ kind: kind === k ? null : EVENT_KINDS[k].slug, day: null })}
              aria-current={kind === k ? "page" : undefined}
              className={`${chip(kind === k)} ${EVENT_KINDS[k].cls}`}
            >
              <span className="ev-dot" aria-hidden="true" />
              {EVENT_KINDS[k].plural}
            </Link>
          ))}
        </nav>

        {/* The month. */}
        <section aria-labelledby="ev-month" className="ev-cal mt-3 rounded-[14px] bg-paper p-3.5 shadow-[0_0_0_0.5px_var(--color-line)]">
          <div className="flex items-center justify-between gap-2">
            <Link href={link({ month: shiftMonth(year, month, -1), day: null })} className="ev-cal-nav" aria-label={t.prevMonth}>
              ‹
            </Link>
            <h2 id="ev-month" className="text-[1rem] font-bold">
              {formatMonth(year, month)}
            </h2>
            <Link href={link({ month: shiftMonth(year, month, 1), day: null })} className="ev-cal-nav" aria-label={t.nextMonth}>
              ›
            </Link>
          </div>
          <div className="ev-cal-grid mt-2">
            {WEEKDAYS.map((w, i) => (
              <abbr key={i} title={WEEKDAY_NAMES[i]} className="ev-cal-wd">
                {w}
              </abbr>
            ))}
            {monthGrid(year, month).map((week) => (
              <div className="contents" key={week[0].key}>
                {week.map((d) => {
                  const events = d.inMonth ? (byDay.get(d.key) ?? []) : [];
                  const cls = `ev-day ${d.inMonth ? "" : "ev-day-out"} ${d.key === todayKey ? "ev-day-today" : ""} ${d.key === day ? "ev-day-on" : ""}`;
                  const inner = (
                    <>
                      <span className="ev-day-n">{d.day}</span>
                      <span className="ev-day-dots" aria-hidden="true">
                        {events.slice(0, 3).map((e) => (
                          <span key={e.id} className={`ev-dot ${EVENT_KINDS[e.kind].cls}`} />
                        ))}
                      </span>
                    </>
                  );
                  return events.length > 0 ? (
                    <Link
                      key={d.key}
                      href={link({ day: d.key === day ? null : d.key })}
                      aria-current={d.key === day ? "date" : undefined}
                      aria-label={`${d.day} ${formatMonth(year, month)}: ${events.map((e) => e.title).join(", ")}`}
                      className={cls}
                    >
                      {inner}
                    </Link>
                  ) : (
                    <span key={d.key} className={cls} aria-hidden={!d.inMonth || undefined}>
                      {inner}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* The chosen day, or the whole month, one group per day. */}
        {day && (
          <SectionHead
            title={formatEventDayLong(new Date(`${day}T12:00:00+05:45`))}
            link={
              <Link href={link({ day: null })} className={sectionLinkClass}>
                {formatMonth(year, month)}
              </Link>
            }
          />
        )}
        {listed.length === 0 ? (
          <p className="mt-4 rounded-[14px] bg-paper px-4 py-8 text-center font-semibold shadow-[0_0_0_0.5px_var(--color-line)]">
            {day ? t.noneThisDay : featured ? t.noneThisMonth : t.noUpcoming}
          </p>
        ) : (
          groups.map((g) => (
            <section key={g.key} aria-label={formatEventDayLong(g.events[0].startsAt)}>
              {!day && <SectionHead title={formatEventDayLong(g.events[0].startsAt)} />}
              <ul className="space-y-2.5">
                {g.events.map((e) => {
                  const full = e.capacity !== null && e.going >= e.capacity && !e.mine;
                  const over = (e.endsAt ?? e.startsAt) < now;
                  const left = e.capacity !== null && !full ? e.capacity - e.going : null;
                  return (
                    <li key={e.id} className={`flex gap-3 rounded-[14px] bg-paper p-3.5 shadow-[0_0_0_0.5px_var(--color-line)] ${EVENT_KINDS[e.kind].cls}`}>
                      <Link href={`/app/events/${e.id}`} className="w-12 shrink-0 text-center" tabIndex={-1} aria-hidden="true">
                        <small className="block text-[0.6875rem] font-bold tracking-[0.06em] text-error uppercase">{MONTHS[Number(nepalDayKey(e.startsAt).slice(5, 7)) - 1]}</small>
                        <b className="block text-[1.5rem] leading-[1.1] font-bold">{Number(nepalDayKey(e.startsAt).slice(8, 10))}</b>
                        <em className="text-[0.6875rem] text-mute not-italic">{formatEventTime(e.startsAt)}</em>
                      </Link>
                      <div className="min-w-0 flex-1">
                        <span className="ev-chip mb-1.5">{EVENT_KINDS[e.kind].label}</span>
                        <Link href={`/app/events/${e.id}`} className="block truncate text-[0.9375rem] font-semibold hover:underline">
                          {e.title}
                        </Link>
                        <span className="mt-0.5 block truncate text-[0.8125rem] text-mute">
                          {[[e.venue, e.city].filter(Boolean).join(", "), left !== null ? t.placesLeft(left) : null].filter(Boolean).join(" · ")}
                        </span>
                        {e.going > 0 && <span className="mt-1.5 block text-[0.75rem] text-mute">{t.goingCount(e.going)}</span>}
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <EventGoingButton eventId={e.id} going={e.mine} full={full} over={over} />
                          {!over && (
                            <a href={`/api/events/${e.id}/ics`} download className={outline}>
                              {t.addToCalendar}
                            </a>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </main>
  );
}
