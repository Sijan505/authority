import { describe, expect, it } from "vitest";
import { brandCollabSchema, broadcastSchema, collabStage, fillRenewal, parseFacts, deadlineFromInput, deadlineToInput, internalLink, isCollabOpen } from "@/lib/brand-collabs";

const collab = { brand: "Kasa", title: "Stylist for a winter lookbook", details: "Two shoot days in Patan, styling twelve looks.", category: "styling", section: "kapas" };

describe("Brand collabs", () => {
  it("accepts a collab and reads the checkboxes", () => {
    const r = brandCollabSchema.parse({ ...collab, deadline: "2026-12-31", notify: "on" });
    expect(r.notify).toBe(true);
    expect(r.removePhoto).toBe(false);
    expect(r.status).toBe("open");
    expect(r.deadline).toBe("2026-12-31");
  });

  it("refuses an unknown option and a short description", () => {
    expect(brandCollabSchema.safeParse({ ...collab, category: "cooking" }).success).toBe(false);
    expect(brandCollabSchema.safeParse({ ...collab, details: "Short" }).success).toBe(false);
  });

  it("a deadline lasts to the end of that day in Nepal", () => {
    const d = deadlineFromInput("2026-12-31");
    expect(deadlineToInput(d)).toBe("2026-12-31");
    expect(isCollabOpen({ status: "open", deadline: d }, new Date("2026-12-31T23:00:00+05:45"))).toBe(true);
    expect(isCollabOpen({ status: "open", deadline: d }, new Date("2027-01-01T00:01:00+05:45"))).toBe(false);
    expect(isCollabOpen({ status: "closed", deadline: null })).toBe(false);
  });
});

describe("Collab sections and facts", () => {
  it("needs Gaas, Baas or Kapas", () => {
    expect(brandCollabSchema.safeParse({ ...collab, section: "other" }).success).toBe(false);
    expect(brandCollabSchema.parse({ ...collab, offer: "15% off" }).section).toBe("kapas");
  });

  it("reads “Label: value” lines, skipping the rest", () => {
    expect(parseFacts("Minimum spend: NPR 1,000\nno colon here\r\nTime: 7:30 pm\n: empty")).toEqual([
      { label: "Minimum spend", value: "NPR 1,000" },
      { label: "Time", value: "7:30 pm" },
    ]);
  });
});

describe("Collab stages", () => {
  it("a draft stays a draft; a live collab past its deadline counts as closed", () => {
    const past = new Date("2026-12-01T00:00:00+05:45");
    const now = new Date("2026-12-17T12:00:00+05:45");
    expect(collabStage({ status: "draft", deadline: null }, now)).toBe("draft");
    expect(collabStage({ status: "open", deadline: null }, now)).toBe("open");
    expect(collabStage({ status: "open", deadline: past }, now)).toBe("closed");
    expect(brandCollabSchema.parse({ ...collab, status: "draft" }).status).toBe("draft");
  });
});

describe("Notifications from the admin", () => {
  it("links only to pages of this site", () => {
    expect(internalLink("/app/events")).toBe(true);
    expect(internalLink("/app/brand-collabs?c=styling")).toBe(true);
    expect(internalLink("//evil.example")).toBe(false);
    expect(internalLink("https://evil.example")).toBe(false);
    expect(internalLink("/\\evil.example")).toBe(false);
  });

  it("an empty link opens Notifications; a field or member must be chosen", () => {
    expect(broadcastSchema.parse({ title: "Hello", text: "A note", audience: "all", link: "" }).link).toBe("/app/notifications");
    expect(broadcastSchema.safeParse({ title: "Hello", text: "A note", audience: "field" }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: "Hello", text: "A note", audience: "member", targetId: "u1" }).success).toBe(true);
  });

  it("members ending soon need a window; {left} and {date} work only for them", () => {
    expect(broadcastSchema.safeParse({ title: "Renew", text: "Ends {left}", audience: "expiring", days: "7" }).success).toBe(true);
    expect(broadcastSchema.safeParse({ title: "Renew", text: "Ends soon", audience: "expiring" }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: "Renew", text: "Ends soon", audience: "expiring", days: "5" }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: "Renew", text: "Ends {left}", audience: "all" }).success).toBe(false);
  });

  it("fills {left} and {date} for each member, in Nepal days", () => {
    // 21 Dec 2026, 07:30 in Nepal.
    const now = new Date("2026-12-21T01:45:00Z");
    expect(fillRenewal("Ends {left}, on {date}", new Date("2026-12-24T12:00:00Z"), now)).toBe("Ends in 3 days, on 24 Dec");
    expect(fillRenewal("Ends {left}", new Date("2026-12-22T05:00:00Z"), now)).toBe("Ends tomorrow");
    expect(fillRenewal("Ends {left}", new Date("2026-12-21T17:00:00Z"), now)).toBe("Ends today");
    expect(fillRenewal("No words to fill", new Date("2026-12-24T12:00:00Z"), now)).toBe("No words to fill");
  });
});
