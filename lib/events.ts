// Events on the members' calendar: kinds, Nepal-time helpers, the month grid and the
// calendar (.ics) file. Pure functions only, so they run anywhere and are unit-tested.

export type EventKindKey = "DINNER" | "LAUNCH" | "MEETUP";

/** Each kind's label and the class that colours it (see .ev-k-* in globals.css). */
export const EVENT_KINDS: Record<EventKindKey, { label: string; plural: string; cls: string; slug: string }> = {
  DINNER: { label: "Dinner", plural: "Dinners", cls: "ev-k-dinner", slug: "dinner" },
  LAUNCH: { label: "Launch", plural: "Launches", cls: "ev-k-launch", slug: "launch" },
  MEETUP: { label: "Members' meet-up", plural: "Meet-ups", cls: "ev-k-meetup", slug: "meetup" },
};
export const eventKindKeys = Object.keys(EVENT_KINDS) as EventKindKey[];

/** The kind for a URL value like "dinner", or null. */
export function kindFromSlug(slug: unknown): EventKindKey | null {
  return eventKindKeys.find((k) => EVENT_KINDS[k].slug === slug) ?? null;
}

// Nepal is UTC+5:45 all year (no daylight saving), so a fixed offset is exact.
const NPT_MS = (5 * 60 + 45) * 60 * 1000;
const TZ = "Asia/Kathmandu";
const pad = (n: number) => String(n).padStart(2, "0");

/** The calendar day of an instant in Nepal, as "YYYY-MM-DD". */
export function nepalDayKey(d: Date) {
  return new Date(d.getTime() + NPT_MS).toISOString().slice(0, 10);
}

/** "YYYY-MM-DDTHH:MM" in Nepal time, for a datetime-local input. */
export function toNepalInput(d: Date | null | undefined) {
  return d ? new Date(d.getTime() + NPT_MS).toISOString().slice(0, 16) : "";
}

/** Reads a datetime-local value typed in Nepal time ("2026-12-20T19:00") as an instant. */
export function parseNepalInput(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const utc = Date.UTC(y, mo - 1, d, h, mi);
  // Reject dates like 31 February, which Date.UTC would roll over.
  if (new Date(utc).getUTCDate() !== d) return null;
  return new Date(utc - NPT_MS);
}

/** A month as { year, month } (month 1–12), from "YYYY-MM", or the current Nepal month. */
export function parseMonth(value: unknown, now = new Date()): { year: number; month: number } {
  const m = typeof value === "string" ? /^(\d{4})-(\d{2})$/.exec(value) : null;
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) return { year, month };
  }
  const [y, mo] = nepalDayKey(now).split("-").map(Number);
  return { year: y, month: mo };
}

export const monthKey = (year: number, month: number) => `${year}-${pad(month)}`;

/** The month before or after, as "YYYY-MM". */
export function shiftMonth(year: number, month: number, by: number) {
  const i = year * 12 + (month - 1) + by;
  return monthKey(Math.floor(i / 12), (i % 12) + 1);
}

/** The instants where a Nepal month starts and the next one starts, for a database range. */
export function monthRange(year: number, month: number) {
  return {
    from: new Date(Date.UTC(year, month - 1, 1) - NPT_MS),
    to: new Date(Date.UTC(year, month, 1) - NPT_MS),
  };
}

export type GridDay = { key: string; day: number; inMonth: boolean };

/** The month as full weeks, Sunday first (the Nepali week), padded with the days around it. */
export function monthGrid(year: number, month: number): GridDay[][] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const start = new Date(first.getTime() - first.getUTCDay() * 86_400_000);
  const weeks: GridDay[][] = [];
  for (let w = 0; w < 6; w++) {
    const week: GridDay[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getTime() + (w * 7 + i) * 86_400_000);
      week.push({ key: d.toISOString().slice(0, 10), day: d.getUTCDate(), inMonth: d.getUTCMonth() === month - 1 });
    }
    // Stop once a week starts in the next month.
    if (w > 3 && !week[0].inMonth) break;
    weeks.push(week);
  }
  return weeks;
}

// ---- Display (always in Nepal time) ----

export const formatMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** "Sat 20 Dec" */
export const formatEventDay = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });

/** "Saturday 20 December 2026" */
export const formatEventDayLong = (d: Date) =>
  d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });

/** "7:00 pm" */
export const formatEventTime = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });

/** "7:00 pm – 10:00 pm", or just the start. */
export const formatEventTimes = (start: Date, end: Date | null) => (end ? `${formatEventTime(start)} – ${formatEventTime(end)}` : formatEventTime(start));

/** Day number and short month for a date badge: { day: "20", month: "DEC" }. */
export function dateBadge(d: Date) {
  const shifted = new Date(d.getTime() + NPT_MS);
  return { day: String(shifted.getUTCDate()), month: shifted.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }).toUpperCase() };
}

// ---- Calendar file ----

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// RFC 5545 text: escape backslashes, semicolons, commas and newlines.
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds a content line to 75 octets, as RFC 5545 asks. */
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (Buffer.byteLength(rest, "utf8") > 75) {
    let cut = 75;
    while (Buffer.byteLength(rest.slice(0, cut), "utf8") > 75) cut--;
    out.push(rest.slice(0, cut));
    rest = " " + rest.slice(cut);
  }
  out.push(rest);
  return out.join("\r\n");
}

/** One event as an .ics file, for "Add to calendar". Without an end time it lasts two hours. */
export function eventIcs(e: { id: string; title: string; description: string; venue: string; city: string; startsAt: Date; endsAt: Date | null; updatedAt: Date }, url: string) {
  const end = e.endsAt ?? new Date(e.startsAt.getTime() + 2 * 3_600_000);
  const where = [e.venue, e.city].filter(Boolean).join(", ");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Authority//Members calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.id}@authoritynepal.com`,
    `DTSTAMP:${icsDate(e.updatedAt)}`,
    `DTSTART:${icsDate(e.startsAt)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(e.title)}`,
    ...(where ? [`LOCATION:${icsText(where)}`] : []),
    `DESCRIPTION:${icsText([e.description, url].filter(Boolean).join("\n\n"))}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
