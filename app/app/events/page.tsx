import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { DateLeaf, EventRow, KindChip } from "@/components/events";
import { MembersLocked } from "@/components/MembersLocked";
import { SocialSwitch } from "@/components/SocialSwitch";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { eventSummaries, upcomingEvents } from "@/lib/events-server";
import {
  EVENT_KINDS,
  eventKindKeys,
  formatEventDayLong,
  formatEventTimes,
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

/**
 * The members' calendar, under Connect: the next event, a month view with a coloured dot for
 * each dinner, launch or meet-up, and the list for the chosen day or month. Members and admins.
 */
export default async function EventsPage({ searchParams }: PageProps<"/app/events">) {
  const viewer = await requireAppAccess();
  const t = copy.events;
  const admin = viewer.isAdmin;
  if (viewer.plan !== "PRO" && !admin) {
    return (
      <main>
        <AppHeader label={copy.app.tabs.connect} title={t.title}>
          <SocialSwitch active="events" />
        </AppHeader>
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
  const byDay = new Map<string, typeof monthEvents>();
  for (const e of monthEvents) {
    const k = nepalDayKey(e.startsAt);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  const listed = day ? (byDay.get(day) ?? []) : monthEvents;
  const featured = next[0];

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
  const chip = (on: boolean) => `shrink-0 rounded-full px-3.5 py-1.5 text-[0.8125rem] transition-colors ${on ? "bg-ink text-ivory" : "bg-gold-pale text-ink hover:bg-line"}`;

  return (
    <main>
      <AppHeader label={copy.app.tabs.connect} title={t.title}>
        <p className="mt-2 text-[0.875rem] text-mute">{t.intro}</p>
        <SocialSwitch active="events" userId={me} />
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-6 pb-12">
        {/* The next event, as a featured card. */}
        {featured && (
          <Link href={`/app/events/${featured.id}`} className={`ev-hero ed-lift block ${EVENT_KINDS[featured.kind].cls}`}>
            <span className="ev-hero-glow" aria-hidden="true" />
            <span className="relative flex items-start gap-4">
              <DateLeaf at={featured.startsAt} className="ev-date-light" />
              <span className="min-w-0 flex-1">
                <span className="ed-kicker block !text-[#f6e1ab]">{t.nextUp}</span>
                <span className="mt-1 block font-serif text-[1.5rem] leading-tight">{featured.title}</span>
                <span className="mt-1 block text-[0.8125rem] opacity-85">
                  {formatEventDayLong(featured.startsAt)} · {formatEventTimes(featured.startsAt, featured.endsAt)}
                </span>
                <span className="block truncate text-[0.8125rem] opacity-85">{[featured.venue, featured.city].filter(Boolean).join(", ")}</span>
              </span>
            </span>
            <span className="relative mt-4 flex items-center justify-between gap-3 border-t border-white/15 pt-3 text-[0.8125rem]">
              <KindChip kind={featured.kind} />
              <span className="opacity-90">{featured.mine ? `✓ ${t.youreGoing}` : t.goingCount(featured.going)}</span>
            </span>
          </Link>
        )}

        {/* Filter by kind. */}
        <nav aria-label="Kind of event" className="swipe-rail -mx-5 mt-6 flex gap-2 overflow-x-auto px-5">
          <Link href={link({ kind: null, day: null })} aria-current={kind ? undefined : "page"} className={chip(!kind)}>
            {t.all}
          </Link>
          {eventKindKeys.map((k) => (
            <Link
              key={k}
              href={link({ kind: kind === k ? null : EVENT_KINDS[k].slug, day: null })}
              aria-current={kind === k ? "page" : undefined}
              className={`${chip(kind === k)} ${EVENT_KINDS[k].cls} inline-flex items-center gap-1.5`}
            >
              <span className="ev-dot" aria-hidden="true" />
              {EVENT_KINDS[k].plural}
            </Link>
          ))}
        </nav>

        {/* The month. */}
        <section aria-labelledby="ev-month" className="ev-cal ed-card mt-4">
          <div className="flex items-center justify-between gap-2">
            <Link href={link({ month: shiftMonth(year, month, -1), day: null })} className="ev-cal-nav" aria-label={t.prevMonth}>
              ‹
            </Link>
            <h2 id="ev-month" className="font-serif text-[1.375rem]">
              {formatMonth(year, month)}
            </h2>
            <Link href={link({ month: shiftMonth(year, month, 1), day: null })} className="ev-cal-nav" aria-label={t.nextMonth}>
              ›
            </Link>
          </div>
          <div className="ev-cal-grid mt-3">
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
          {/* Key */}
          <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-line pt-3 text-[0.75rem] text-mute">
            {eventKindKeys.map((k) => (
              <span key={k} className={`inline-flex items-center gap-1.5 ${EVENT_KINDS[k].cls}`}>
                <span className="ev-dot" aria-hidden="true" />
                {EVENT_KINDS[k].plural}
              </span>
            ))}
          </div>
        </section>

        {/* The chosen day, or the whole month. */}
        <section aria-labelledby="ev-list" className="mt-8">
          <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
            <h2 id="ev-list" className="font-serif text-[1.375rem]">
              {day ? formatEventDayLong(new Date(`${day}T12:00:00+05:45`)) : formatMonth(year, month)}
            </h2>
            {day && (
              <Link href={link({ day: null })} className="text-[0.8125rem] text-tika hover:underline">
                {formatMonth(year, month)}
              </Link>
            )}
          </div>
          {listed.length === 0 ? (
            <p className="ed-card p-6 text-center text-mute">{day ? t.noneThisDay : featured ? t.noneThisMonth : t.noUpcoming}</p>
          ) : (
            <ul className="space-y-3">
              {listed.map((e) => (
                <EventRow key={e.id} e={e} />
              ))}
            </ul>
          )}
        </section>

        {admin && (
          <p className="mt-8 text-center text-[0.8125rem] text-mute">
            {t.adminNote}{" "}
            <Link href="/admin/events" className="link">
              {t.manage}
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
