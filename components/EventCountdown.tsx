"use client";

import { useSyncExternalStore } from "react";
import { copy } from "@/content/copy";

const t = copy.events;

// One shared clock that ticks each second while something is listening.
const listeners = new Set<() => void>();
let timer: number | undefined;
let now = 0;
function subscribe(fn: () => void) {
  listeners.add(fn);
  if (timer === undefined) {
    now = Date.now();
    timer = window.setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(fn);
    if (!listeners.size) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}
const read = () => now || Date.now();
// On the server (and the first paint) the time is unknown, so the cells show dashes.
const readServer = () => 0;

/** How long until an event, in one short phrase ("20 days", "5 hours", "12 min"), live; "Happening now" while it's on. */
export function EventStartsIn({ startsAt, endsAt, prefix = "" }: { startsAt: string; endsAt: string | null; prefix?: string }) {
  const at = useSyncExternalStore(subscribe, read, readServer);
  if (!at) return null;
  const start = new Date(startsAt).getTime();
  const end = endsAt ? new Date(endsAt).getTime() : start + 3 * 3_600_000;
  if (at >= end) return null;
  if (at >= start) return <span className="ed-live">{t.happeningNow}</span>;
  const mins = Math.max(1, Math.round((start - at) / 60_000));
  const days = Math.floor(mins / 1440);
  const hours = Math.floor(mins / 60);
  const text = days >= 1 ? `${days} ${days === 1 ? "day" : "days"}` : hours >= 1 ? `${hours} ${hours === 1 ? "hour" : "hours"}` : `${mins} min`;
  return (
    <span>
      {prefix}
      <b>{text}</b>
    </span>
  );
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * A live countdown in cells (days, hours, minutes, seconds) for the locked event card. Dashes until
 * the browser knows the time; "Happening now" while the event is on; nothing once it's over.
 */
export function EventCountdownCells({ startsAt, endsAt }: { startsAt: string; endsAt: string | null }) {
  const at = useSyncExternalStore(subscribe, read, readServer);
  const start = new Date(startsAt).getTime();
  const end = endsAt ? new Date(endsAt).getTime() : start + 3 * 3_600_000;
  if (at && at >= end) return null;
  if (at && at >= start) {
    return (
      <p className="lk-count lk-count-live" role="status">
        {t.happeningNow}
      </p>
    );
  }
  const secs = at ? Math.max(0, Math.floor((start - at) / 1000)) : null;
  const u = t.countdown;
  const cells: [string, string][] =
    secs === null
      ? [u.days, u.hours, u.mins, u.secs].map((l) => ["–", l])
      : [
          [String(Math.floor(secs / 86400)), u.days],
          [pad2(Math.floor(secs / 3600) % 24), u.hours],
          [pad2(Math.floor(secs / 60) % 60), u.mins],
          [pad2(secs % 60), u.secs],
        ];
  const label =
    secs === null
      ? t.startsIn
      : `${t.startsIn} ${Math.floor(secs / 86400)} ${u.days.toLowerCase()}, ${Math.floor(secs / 3600) % 24} ${u.hours.toLowerCase()}`;
  return (
    <div className="lk-count">
      <p className="lk-count-h">{t.startsIn}</p>
      <div className="lk-count-cells" role="timer" aria-label={label}>
        {cells.map(([v, l]) => (
          <span key={l} aria-hidden="true">
            <b>{v}</b>
            <small>{l}</small>
          </span>
        ))}
      </div>
    </div>
  );
}
