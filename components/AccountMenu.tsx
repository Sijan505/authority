"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SignOutButton } from "@/components/AuthButtons";
import { Avatar } from "@/components/Avatar";
import { ChatBackgroundPicker } from "@/components/ChatBackground";
import { accountText } from "@/content/account-page";

const m = accountText.menu;

export type MenuItem = { href: string; label: string; icon: string; badge?: number };
export type MenuSection = { title: string; items: MenuItem[] };

function Icon({ d, className = "h-8 w-8" }: { d: string; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-[10px] bg-gold-pale text-tika ${className}`}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </span>
  );
}

/** The Account screen's hamburger: a button with a dot for unread notifications, and a drawer from the right. */
export function AccountMenu({ name, image, sub, sections, unread, footer }: { name: string; image: string | null; sub: string; sections: MenuSection[]; unread: number; footer: string }) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    const back = openRef.current;
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      back?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={openRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unread ? `${m.open}, ${m.unread(unread)}` : m.open}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-[5px] rounded-[14px] border border-line bg-paper"
      >
        <i className="block h-0.5 w-[18px] rounded bg-ink" />
        <i className="ml-1.5 block h-0.5 w-3 rounded bg-tika" />
        <i className="block h-0.5 w-[18px] rounded bg-ink" />
        {unread > 0 && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-error ring-2 ring-paper" aria-hidden="true" />}
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={m.label}>
            <button type="button" aria-label={m.close} tabIndex={-1} className="absolute inset-0 animate-[fade-in_.2s_ease-out] bg-[#2e1209]/45" onClick={() => setOpen(false)} />
            <nav className="absolute inset-y-0 right-0 flex w-[min(300px,85vw)] animate-[drawer-in_.22s_ease-out] flex-col overflow-y-auto bg-ivory px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-[-10px_0_30px_rgb(46_18_9/0.25)]">
              <style>{"@keyframes drawer-in{from{transform:translateX(100%)}}@keyframes fade-in{from{opacity:0}}"}</style>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label={m.close}
                className="absolute top-[calc(env(safe-area-inset-top)+1.25rem)] right-4 grid h-9 w-9 place-items-center rounded-xl border border-line bg-paper text-[1.125rem]"
              >
                ✕
              </button>
              <div className="flex items-center gap-3 border-b border-line pr-10 pb-4">
                <Avatar name={name} image={image} size={54} shape="square" />
                <div className="min-w-0">
                  <p className="truncate font-serif text-[1.0625rem]">{name}</p>
                  {sub && <p className="mt-0.5 text-[0.75rem] text-mute">{sub}</p>}
                </div>
              </div>

              {sections.map((s) => (
                <div key={s.title}>
                  <p className="mt-4 mb-1.5 text-[0.625rem] tracking-[0.2em] text-mute uppercase">{s.title}</p>
                  <ul>
                    {s.items.map((it) => (
                      <li key={it.href + it.label}>
                        <Link href={it.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center gap-3 rounded-xl px-1 py-1.5 text-[0.9375rem] hover:bg-gold-pale/40">
                          <Icon d={it.icon} />
                          <span className="flex-1">{it.label}</span>
                          {!!it.badge && (
                            <span className="rounded-full bg-error px-[7px] py-0.5 text-[0.625rem] text-white">
                              <span className="sr-only">{m.unread(it.badge)}: </span>
                              {it.badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <ChatBackgroundPicker />

              <div className="mt-auto flex flex-col gap-1.5 pt-6">
                <SignOutButton className="min-h-11 px-1 text-left text-[0.875rem] font-semibold text-error" callbackUrl="/app" label={accountText.logOut} />
                <small className="px-1 text-[0.625rem] text-mute">{footer}</small>
              </div>
            </nav>
          </div>,
          document.body,
        )}
    </>
  );
}
