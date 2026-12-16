"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";

/** The tabs on a member's profile (About / Open to collab / Places), with a gold underline under the open one. */
export function ProfileTabs({ tabs }: { tabs: { key: string; label: string; content: React.ReactNode }[] }) {
  const [open, setOpen] = useState(tabs[0]?.key);
  const id = useId();
  return (
    <div>
      <div role="tablist" className="grid border-b border-line" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t) => {
          const on = t.key === open;
          return (
            <button
              key={t.key}
              id={`${id}-${t.key}-tab`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`${id}-${t.key}`}
              onClick={() => setOpen(t.key)}
              className={`relative min-h-12 px-2 text-[0.9375rem] transition-colors ${on ? "text-ink" : "text-mute hover:text-ink"}`}
            >
              {t.label}
              <span className={`absolute inset-x-0 -bottom-px h-0.5 bg-tika transition-opacity ${on ? "opacity-100" : "opacity-0"}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div key={t.key} id={`${id}-${t.key}`} role="tabpanel" aria-labelledby={`${id}-${t.key}-tab`} hidden={t.key !== open} className="px-4 pt-5 pb-6">
          {t.content}
        </div>
      ))}
    </div>
  );
}

/** "Show membership card": opens the member's card face (no QR) over the page. */
export function ShowCardButton({ label, closeLabel, children }: { label: string; closeLabel: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = overflow;
    };
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-alt min-w-0 flex-1 !rounded-lg !px-3 leading-tight">
        {label}
      </button>
      {open &&
        createPortal(
          <div className="ig-sheet-backdrop fixed inset-0 z-[70] grid place-items-center p-5" onPointerDown={(e) => e.target === e.currentTarget && setOpen(false)}>
            <div role="dialog" aria-modal="true" aria-label={label} className="ig-sheet w-full max-w-md">
              {children}
              <button type="button" onClick={() => setOpen(false)} className="mt-4 w-full rounded-2xl bg-paper py-3.5 text-[1rem] font-medium text-ink shadow-xl">
                {closeLabel}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
