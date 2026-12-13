import { describe, expect, it } from "vitest";
import { dateBadge, eventIcs, formatEventTime, kindFromSlug, monthGrid, monthRange, nepalDayKey, parseMonth, parseNepalInput, shiftMonth, toNepalInput } from "@/lib/events";
import { eventSchema } from "@/lib/validation";

describe("Nepal time", () => {
  it("reads a typed Nepal time as the right instant (UTC+5:45) and writes it back", () => {
    const d = parseNepalInput("2026-12-20T19:00")!;
    expect(d.toISOString()).toBe("2026-12-20T13:15:00.000Z");
    expect(toNepalInput(d)).toBe("2026-12-20T19:00");
    expect(formatEventTime(d)).toBe("7:00 pm");
  });

  it("refuses impossible dates and junk", () => {
    expect(parseNepalInput("2026-02-31T10:00")).toBeNull();
    expect(parseNepalInput("2026-12-20T24:00")).toBeNull();
    expect(parseNepalInput("tomorrow")).toBeNull();
  });

  it("puts a late-evening UTC instant on the next Nepal day", () => {
    // 20:00 UTC on the 20th is 01:45 on the 21st in Kathmandu.
    expect(nepalDayKey(new Date("2026-12-20T20:00:00Z"))).toBe("2026-12-21");
    expect(dateBadge(new Date("2026-12-20T20:00:00Z"))).toEqual({ day: "21", month: "DEC" });
  });
});

describe("month", () => {
  it("parses ?month= and falls back to the current Nepal month", () => {
    expect(parseMonth("2027-03")).toEqual({ year: 2027, month: 3 });
    expect(parseMonth("2027-13", new Date("2026-12-31T19:00:00Z"))).toEqual({ year: 2027, month: 1 }); // already 1 Jan in Nepal
  });

  it("steps across years", () => {
    expect(shiftMonth(2026, 12, 1)).toBe("2027-01");
    expect(shiftMonth(2027, 1, -1)).toBe("2026-12");
  });

  it("covers exactly the Nepal month", () => {
    const { from, to } = monthRange(2026, 12);
    expect(from.toISOString()).toBe("2026-11-30T18:15:00.000Z");
    expect(to.toISOString()).toBe("2026-12-31T18:15:00.000Z");
  });

  it("lays the month out in Sunday-first weeks", () => {
    const weeks = monthGrid(2026, 12); // 1 December 2026 is a Tuesday
    expect(weeks[0][0]).toEqual({ key: "2026-11-29", day: 29, inMonth: false });
    expect(weeks[0][2]).toEqual({ key: "2026-12-01", day: 1, inMonth: true });
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    const days = weeks.flat().filter((d) => d.inMonth).map((d) => d.day);
    expect(days).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    expect(weeks.length).toBe(5);
  });
});

describe("kinds", () => {
  it("maps URL values to kinds", () => {
    expect(kindFromSlug("dinner")).toBe("DINNER");
    expect(kindFromSlug("meetup")).toBe("MEETUP");
    expect(kindFromSlug("party")).toBeNull();
  });
});

describe("calendar file", () => {
  const e = {
    id: "ev1",
    title: "Supper, wine; and talk",
    description: "Dress code: smart.\nHosted by the team.",
    venue: "Dwarika's",
    city: "Kathmandu",
    startsAt: new Date("2026-12-20T13:15:00Z"),
    endsAt: null,
    updatedAt: new Date("2026-12-13T00:00:00Z"),
  };
  const ics = eventIcs(e, "https://www.authoritynepal.com/app/events/ev1");

  it("is a valid VEVENT with escaped text and a two-hour default length", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261220T131500Z");
    expect(ics).toContain("DTEND:20261220T151500Z");
    expect(ics).toContain(String.raw`SUMMARY:Supper\, wine\; and talk`);
    expect(ics).toContain("LOCATION:Dwarika's\\, Kathmandu");
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
  });

  it("folds long lines to 75 octets", () => {
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
  });
});

describe("event form", () => {
  const base = { kind: "DINNER", title: "Supper", venue: "Dwarika's", startsAt: "2026-12-20T19:00" };

  it("accepts a minimal event and reads times as Nepal time", () => {
    const r = eventSchema.safeParse(base);
    expect(r.success).toBe(true);
    expect(r.data!.startsAt.toISOString()).toBe("2026-12-20T13:15:00.000Z");
    expect(r.data!.capacity).toBeNull();
    expect(r.data!.endsAt).toBeNull();
  });

  it("needs the end after the start, a whole number of places and a start time", () => {
    expect(eventSchema.safeParse({ ...base, endsAt: "2026-12-20T18:00" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...base, capacity: "2.5" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...base, startsAt: "" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...base, kind: "PARTY" }).success).toBe(false);
  });
});
