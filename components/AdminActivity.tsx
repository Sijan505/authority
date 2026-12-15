"use client";

import { useEffect, useId, useRef, useState } from "react";

type Entry = { id: string; at: string; time: string; admin: string; text: string };

/**
 * The bell: opens a small panel with the last 50 changes admins made,
 * newest first, with Nepal times. Loads each time it opens, so it is always current.
 */
export function AdminActivityBell({ align = "left" }: { align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  async function load() {
    setFailed(false);
    try {
      const res = await fetch("/api/admin/activity", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setEntries(((await res.json()) as { entries: Entry[] }).entries);
    } catch {
      setFailed(true);
    }
  }

  function toggle() {
    if (!open) void load();
    setOpen(!open);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Recent admin activity"
        title="Recent admin activity"
        className="grid h-9 w-9 place-items-center rounded-full text-mute hover:bg-black/5 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b07a14]"
      >
        <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
        </svg>
      </button>
      {open && (
        <section
          id={panelId}
          aria-label="Recent admin activity"
          className={`absolute top-11 z-[90] w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#b07a14]/40 bg-[#fcfbf0] text-[#2e1209] shadow-xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <header className="flex items-center justify-between border-b border-[#b07a14]/25 px-4 py-2.5">
            <h2 className="text-[0.875rem] font-semibold">Recent activity</h2>
            <span className="text-[0.75rem] text-[#2e1209]/60">Last 50 · Nepal time</span>
          </header>
          <div className="max-h-[60vh] overflow-y-auto">
            {failed ? (
              <p className="px-4 py-4 text-[0.875rem]">
                Could not load the activity.{" "}
                <button type="button" onClick={() => void load()} className="underline">
                  Try again
                </button>
              </p>
            ) : entries === null ? (
              <p className="px-4 py-4 text-[0.875rem] text-[#2e1209]/70">Loading…</p>
            ) : entries.length === 0 ? (
              <p className="px-4 py-4 text-[0.875rem] text-[#2e1209]/70">No changes yet.</p>
            ) : (
              <ol className="divide-y divide-[#b07a14]/15">
                {entries.map((e) => (
                  <li key={e.id} className="px-4 py-2.5">
                    <p className="text-[0.875rem] leading-snug">{e.text}</p>
                    <p className="mt-0.5 text-[0.75rem] text-[#2e1209]/65">
                      {e.admin} · <time dateTime={e.at}>{e.time}</time>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
