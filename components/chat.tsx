// Instagram-style conversation pieces shared by private messages and the members' group:
// grouping consecutive messages into runs, bubble shapes and timestamps. Server-safe (no hooks).

const TZ = "Asia/Kathmandu";
/** Messages from one person less than this far apart join one run (tighter corners, one time). */
const RUN_GAP_MS = 5 * 60_000;
/** A gap this long gets a centred date-and-time divider. */
const DIVIDER_GAP_MS = 60 * 60_000;

export const chatTime = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const chatDay = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });

/** "Today 18:42", "Yesterday 09:10" or "Tue 9 Dec, 18:42", for the centred dividers. */
export function chatDivider(d: Date, now = new Date()) {
  const day = chatDay(d);
  if (day === chatDay(now)) return `Today ${chatTime(d)}`;
  if (day === chatDay(new Date(now.getTime() - 86_400_000))) return `Yesterday ${chatTime(d)}`;
  return `${day}, ${chatTime(d)}`;
}

export type RunPos = "single" | "first" | "middle" | "last";

type Item = { author: string; createdAt: Date; joins?: boolean };

/**
 * For each message: whether a divider goes above it, and where it sits in its run.
 * `joins: false` (e.g. a join notice) never joins a run.
 */
export function layoutThread<T extends Item>(items: T[]) {
  const joined = (a: T | undefined, b: T | undefined) =>
    !!a &&
    !!b &&
    a.joins !== false &&
    b.joins !== false &&
    a.author === b.author &&
    b.createdAt.getTime() - a.createdAt.getTime() < RUN_GAP_MS &&
    chatDay(a.createdAt) === chatDay(b.createdAt);

  return items.map((m, i) => {
    const prev = items[i - 1];
    const next = items[i + 1];
    const divider = !prev || chatDay(prev.createdAt) !== chatDay(m.createdAt) || m.createdAt.getTime() - prev.createdAt.getTime() > DIVIDER_GAP_MS;
    const withPrev = !divider && joined(prev, m);
    const withNext = joined(m, next) && !(next && (chatDay(m.createdAt) !== chatDay(next.createdAt) || next.createdAt.getTime() - m.createdAt.getTime() > DIVIDER_GAP_MS));
    const pos: RunPos = withPrev ? (withNext ? "middle" : "last") : withNext ? "first" : "single";
    return { m, divider, pos, endsRun: pos === "single" || pos === "last" };
  });
}

/** The bubble's classes: gradient for your own, grey for theirs, corners tightened inside a run. */
export function bubbleClass(mine: boolean, pos: RunPos) {
  return `ig-bubble ${mine ? "ig-mine" : "ig-theirs"} ig-${pos}`;
}

export function Divider({ at }: { at: Date }) {
  return <p className="my-5 text-center text-[0.75rem] font-medium text-mute">{chatDivider(at)}</p>;
}

/** The small time (and Edited / Seen) under the last bubble of a run. */
export function RunTime({ at, mine, edited, seen, editedLabel, seenLabel }: { at: Date; mine: boolean; edited?: boolean; seen?: boolean; editedLabel: string; seenLabel: string }) {
  return (
    <p className={`mt-1 px-2 text-[0.6875rem] text-mute ${mine ? "text-right" : "text-left"}`}>
      {edited && `${editedLabel} · `}
      {chatTime(at)}
      {seen && ` · ${seenLabel}`}
    </p>
  );
}

/** Instagram-style short age: "now", "5m", "2h", "3d", "2w", then the date. */
export function chatAgo(d: Date, now = new Date()) {
  const s = Math.max(0, (now.getTime() - d.getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86_400) return `${Math.floor(s / 86_400)}d`;
  if (s < 5 * 7 * 86_400) return `${Math.floor(s / (7 * 86_400))}w`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ });
}
