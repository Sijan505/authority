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

/** A live countdown to an event: days, hours, minutes, seconds; "Happening now" once it starts. */
export function EventCountdown({ startsAt, endsAt }: { startsAt: string; endsAt: string | null }) {
  const at = useSyncExternalStore(subscribe, read, readServer);
  const start = new Date(startsAt).getTime();
  // Without an end time, an event counts as on for three hours.
  const end = endsAt ? new Date(endsAt).getTime() : start + 3 * 3_600_000;

  if (at && at >= start && at < end) {
    return (
      <p className="cu-live">
        <span className="cu-live-dot" aria-hidden="true" />
        {t.happeningNow}
      </p>
    );
  }

  const left = at ? Math.max(0, Math.floor((start - at) / 1000)) : null;
  const parts =
    left === null
      ? null
      : { days: Math.floor(left / 86_400), hours: Math.floor(left / 3600) % 24, minutes: Math.floor(left / 60) % 60, seconds: left % 60 };
  const cells = (["days", "hours", "minutes", "seconds"] as const).map((k) => ({
    k,
    value: parts ? String(parts[k]).padStart(k === "days" ? 1 : 2, "0") : "–",
  }));

  return (
    <div>
      <p className="cu-eyebrow">{t.startsIn}</p>
      <div className="cu-count" role="timer" aria-label={parts ? t.countdownLabel(parts.days, parts.hours, parts.minutes) : t.startsIn}>
        {cells.map((c) => (
          <span key={c.k} className="cu-cell" aria-hidden="true">
            <span className="cu-num">{c.value}</span>
            <span className="cu-unit">{t.countdownUnits[c.k]}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
