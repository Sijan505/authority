import { describe, expect, it } from "vitest";
import { type FeedActor, type FeedItem, type RequestState, buildFeed, placeInLink } from "@/lib/notification-feed";

const NOW = new Date("2026-12-17T12:00:00+05:45");
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const H = 3_600_000;
const D = 24 * H;

const kramash: FeedActor = { id: "u1", name: "Kramash Shrestha", role: "MEMBER" };
const asha: FeedActor = { id: "u2", name: "Asha Rai", role: "MEMBER" };
const bimal: FeedActor = { id: "u3", name: "Bimal KC", role: "MEMBER" };
const admin: FeedActor = { id: "a1", name: "Sijan (admin)", role: "ADMIN" };

let n = 0;
const item = (o: Partial<FeedItem> & { actor: FeedActor | null }): FeedItem => ({
  id: `n${++n}`,
  type: "message",
  text: "Sent you a message",
  link: `/app/messages/${o.actor?.id}`,
  readAt: null,
  createdAt: ago(H),
  ...o,
});
const sentence = (parts: { text: string }[]) => parts.map((p) => p.text).join("");
const feed = (items: FeedItem[], requests: Map<string, RequestState> = new Map()) => buildFeed(items, requests, NOW);

describe("Notifications feed", () => {
  it("collapses three messages from one member into one row", () => {
    const g = feed([item({ actor: kramash, createdAt: ago(H) }), item({ actor: kramash, createdAt: ago(2 * H) }), item({ actor: kramash, createdAt: ago(3 * H) })]);
    expect(g).toHaveLength(1);
    expect(g[0].rows).toHaveLength(1);
    expect(sentence(g[0].rows[0].parts)).toBe("Kramash Shrestha sent you 3 messages.");
    expect(g[0].rows[0].parts[0]).toEqual({ bold: true, text: "Kramash Shrestha" });
    expect(g[0].rows[0].link).toBe("/app/messages/u1");
  });

  it("collapses messages from several members: “Kramash and 2 others sent you messages.”", () => {
    const g = feed([item({ actor: kramash }), item({ actor: asha }), item({ actor: bimal }), item({ actor: asha })]);
    expect(g[0].rows).toHaveLength(1);
    expect(sentence(g[0].rows[0].parts)).toBe("Kramash Shrestha and 2 others sent you messages.");
    expect(g[0].rows[0].link).toBe("/app/messages");
    const two = feed([item({ actor: kramash }), item({ actor: asha })]);
    expect(sentence(two[0].rows[0].parts)).toBe("Kramash Shrestha and Asha Rai sent you messages.");
  });

  it("shows only the groups that have rows, in order", () => {
    const g = feed([item({ actor: kramash, createdAt: ago(H) }), item({ actor: asha, type: "forum.reply", text: "Asha Rai replied to your post", link: "/app/forum", createdAt: ago(20 * D) })]);
    expect(g.map((x) => x.label)).toEqual(["Today", "Earlier"]);
    const week = feed([item({ actor: kramash, createdAt: ago(3 * D) })]);
    expect(week.map((x) => x.label)).toEqual(["This week"]);
    expect(feed([])).toEqual([]);
  });

  it("a request waiting shows Accept; once accepted, the same row says you're connected", () => {
    const req = item({ actor: asha, type: "connect.request", text: "Asha Rai wants to connect with you.", link: "/app/members?tab=requests" });
    const waiting = feed([req], new Map([["u2", "PENDING"]]));
    expect(waiting[0].rows[0].acceptFrom).toBe("u2");
    expect(sentence(waiting[0].rows[0].parts)).toBe("Asha Rai wants to connect with you.");
    const accepted = feed([req], new Map([["u2", "ACCEPTED"]]));
    expect(accepted[0].rows).toHaveLength(1);
    expect(accepted[0].rows[0].key).toBe(req.id); // the same row, updated in place
    expect(accepted[0].rows[0].acceptFrom).toBeUndefined();
    expect(sentence(accepted[0].rows[0].parts)).toBe("You and Asha Rai are now connected.");
    expect(accepted[0].rows[0].link).toBe("/app/members/u2");
    const declined = feed([req], new Map([["u2", "DECLINED"]]));
    expect(sentence(declined[0].rows[0].parts)).toBe("You declined Asha Rai's request.");
    // Withdrawn: nothing left to answer, so no row.
    expect(feed([req])).toEqual([]);
  });

  it("never shows an admin's own name, and never a username: “AUTHORITY team”", () => {
    const g = feed([item({ actor: admin, type: "place.approved", text: "AUTHORITY team approved Thakali Kitchen. It's now on Gaas.", link: "/app/places/gaas/m-gaas-thakali-kitchen" })]);
    expect(sentence(g[0].rows[0].parts)).toBe("AUTHORITY team approved Thakali Kitchen. It's now on Gaas.");
    expect(g[0].rows[0].parts[0]).toEqual({ bold: true, text: "AUTHORITY team" });
    const old = feed([item({ actor: admin, type: "exchange.approved", text: "Sijan (admin) approved your post", link: "/app/exchange/mine" })]);
    expect(sentence(old[0].rows[0].parts)).toBe("AUTHORITY team approved your post");
    const nameless = feed([item({ actor: { id: "u9", name: null, role: "MEMBER" } })]);
    expect(sentence(nameless[0].rows[0].parts)).toBe("A member sent you a message.");
  });

  it("a message from the team reads “AUTHORITY team: …”, and two never collapse into one", () => {
    const msg = (text: string) => item({ actor: admin, type: "admin.message", text, link: "/app/events" });
    const g = feed([msg("Winter supper: Seats open tonight."), msg("Reminder: Dress code is black tie.")]);
    expect(g[0].rows).toHaveLength(2);
    expect(sentence(g[0].rows[0].parts)).toBe("AUTHORITY team: Winter supper: Seats open tonight.");
    expect(g[0].rows[0].parts[0]).toEqual({ bold: true, text: "AUTHORITY team" });
  });

  it("marks a row unread if any event in it is unread", () => {
    const g = feed([item({ actor: kramash, readAt: NOW }), item({ actor: kramash, readAt: null })]);
    expect(g[0].rows[0].unread).toBe(true);
    expect(feed([item({ actor: kramash, readAt: NOW })])[0].rows[0].unread).toBe(false);
  });

  it("finds the place in a place notification's link, for its thumbnail", () => {
    expect(placeInLink("/app/places/gaas/m-gaas-thakali-kitchen")).toEqual({ section: "gaas", osmId: "m-gaas-thakali-kitchen" });
    expect(placeInLink("/app/places/mine")).toBeNull();
    expect(placeInLink("/app/messages/u1")).toBeNull();
  });
});
