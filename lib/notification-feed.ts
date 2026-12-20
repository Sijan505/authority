/**
 * The Notifications screen, Instagram-style (app/app/notifications/page.tsx): which rows show,
 * how repeated events collapse into one, and the sentence each row says. Pure, so it's tested
 * on its own (tests/notification-feed.test.ts).
 */

export type FeedActor = { id: string; name: string | null; role: string; image?: string | null };
export type FeedItem = {
  id: string;
  type: string;
  text: string;
  link: string;
  readAt: Date | null;
  createdAt: Date;
  actor: FeedActor | null;
};
/** A connection request's state now, by requester id: it decides the request row. */
export type RequestState = "PENDING" | "ACCEPTED" | "DECLINED";

/** One part of a row's sentence: the bold name(s), or plain text. */
export type Part = { bold?: boolean; text: string };
export type FeedRow = {
  key: string;
  type: string;
  link: string;
  unread: boolean;
  createdAt: Date;
  actor: FeedActor | null;
  parts: Part[];
  /** Set on a request still waiting: the row shows "Accept". */
  acceptFrom?: string;
};
export type FeedGroup = { label: "Today" | "This week" | "Earlier"; rows: FeedRow[] };

export const TEAM = "AUTHORITY team";

/** Never a username: the member's name, or "AUTHORITY team" for admin accounts. */
export const displayName = (a: FeedActor | null) => (!a ? TEAM : a.role === "ADMIN" ? TEAM : (a.name ?? "").trim() || "A member");

const dayKey = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: "Asia/Kathmandu" });
const WEEK = 7 * 86_400_000;

/** Messages from anyone collapse together; mentions and replies by kind; the rest by what they're about. */
function collapseKey(n: FeedItem) {
  if (n.type === "message") return "message";
  // Each message from the team is its own row, even when two open the same page.
  if (n.type === "admin.message") return n.id;
  if (n.type === "mention" || n.type === "group.reply" || n.type === "group.message") return n.type;
  if (n.type === "connect.request" || n.type === "connect.accepted") return `${n.type}|${n.actor?.id ?? n.id}`;
  return `${n.type}|${n.link}|${n.actor?.id ?? ""}`;
}

/** "Asha", "Asha and Bimal", "Asha and 2 others": the names, bold. */
function names(actors: FeedActor[]): Part[] {
  const [a, b] = actors.map(displayName);
  if (actors.length === 1) return [{ bold: true, text: a }];
  if (actors.length === 2) return [{ bold: true, text: a }, { text: " and " }, { bold: true, text: b }];
  return [{ bold: true, text: a }, { text: ` and ${actors.length - 1} others` }];
}

/** The stored sentence with the actor's name in bold (and "AUTHORITY team" for admins). */
function fromText(n: FeedItem): Part[] {
  const text = n.text.trim();
  const shown = displayName(n.actor);
  for (const raw of [shown, n.actor?.name?.trim()].filter((x): x is string => !!x)) {
    if (text.startsWith(raw)) return [{ bold: true, text: shown }, { text: text.slice(raw.length) }];
  }
  if (!n.actor) return [{ text }];
  // A notice whose stored text doesn't start with the name ("Sent you a message"): name, then the rest.
  return [{ bold: true, text: shown }, { text: ` ${text.charAt(0).toLowerCase()}${text.slice(1)}` }];
}

function sentence(type: string, items: FeedItem[], actors: FeedActor[], request?: RequestState): Part[] {
  const who = names(actors);
  const many = actors.length > 1;
  switch (type) {
    case "message":
      if (many) return [...who, { text: " sent you messages." }];
      return [...who, { text: items.length > 1 ? ` sent you ${items.length} messages.` : " sent you a message." }];
    case "mention":
      return [...who, { text: " mentioned you in the members' group." }];
    case "group.reply":
      return [...who, { text: " replied to you in the members' group." }];
    case "group.message":
      return [...who, { text: " wrote in the members' group." }];
    case "connect.request":
      if (request === "ACCEPTED") return [{ text: "You and " }, ...who, { text: " are now connected." }];
      if (request === "DECLINED") return [{ text: "You declined " }, ...who, { text: "'s request." }];
      return [...who, { text: " wants to connect with you." }];
    case "admin.message":
      return [{ bold: true, text: TEAM }, { text: `: ${items[0].text.trim()}` }];
    default:
      return fromText(items[0]);
  }
}

/**
 * Groups notifications (newest first) under Today, This week and Earlier, keeping only groups
 * with rows. Within a group, repeated events collapse into one row. A connection request row
 * follows the request: "Accept" while it waits, then "You and X are now connected" in its place.
 * A withdrawn request's row is dropped.
 */
export function buildFeed(items: FeedItem[], requests: Map<string, RequestState>, now = new Date()): FeedGroup[] {
  const label = (d: Date): FeedGroup["label"] => (dayKey(d) === dayKey(now) ? "Today" : now.getTime() - d.getTime() < WEEK ? "This week" : "Earlier");
  const groups: FeedGroup[] = [
    { label: "Today", rows: [] },
    { label: "This week", rows: [] },
    { label: "Earlier", rows: [] },
  ];
  const buckets = new Map<string, FeedItem[]>();
  const order: string[] = [];
  for (const n of items) {
    let request: RequestState | undefined;
    if (n.type === "connect.request") {
      request = n.actor ? requests.get(n.actor.id) : undefined;
      if (!request) continue; // withdrawn: nothing to answer any more
    }
    const k = `${label(n.createdAt)}|${collapseKey(n)}`;
    if (!buckets.has(k)) {
      buckets.set(k, []);
      order.push(k);
    }
    buckets.get(k)!.push(n);
  }
  for (const k of order) {
    const list = buckets.get(k)!;
    const latest = list[0];
    const actors: FeedActor[] = [];
    for (const n of list) if (n.actor && !actors.some((a) => a.id === n.actor!.id)) actors.push(n.actor);
    const request = latest.type === "connect.request" && latest.actor ? requests.get(latest.actor.id) : undefined;
    const row: FeedRow = {
      key: latest.id,
      type: latest.type,
      link: latest.type === "message" && actors.length > 1 ? "/app/messages" : latest.link,
      unread: list.some((n) => !n.readAt),
      createdAt: latest.createdAt,
      actor: latest.actor,
      parts: sentence(latest.type, list, actors, request),
      ...(request === "PENDING" && latest.actor ? { acceptFrom: latest.actor.id } : {}),
    };
    if (request === "ACCEPTED" && latest.actor) row.link = `/app/members/${latest.actor.id}`;
    groups.find((g) => g.label === label(latest.createdAt))!.rows.push(row);
  }
  return groups.filter((g) => g.rows.length > 0);
}

/** The related place in a place notification's link (/app/places/<section>/<id>), for its thumbnail. */
export function placeInLink(link: string) {
  const m = /^\/app\/places\/(gaas|baas|kapas)\/([a-z0-9-]+)$/.exec(link);
  return m && m[2] !== "mine" && m[2] !== "new" ? { section: m[1], osmId: m[2] } : null;
}
