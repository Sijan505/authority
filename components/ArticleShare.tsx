"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { shareArticle } from "@/app/actions/article-share";
import { forwardTargets } from "@/app/actions/social";
import { Avatar } from "@/components/Avatar";
import { copy } from "@/content/copy";
import "./article-filter.css";

const t = copy.articles.shareSheet;
type Person = { id: string; name: string; image: string | null };
const ROOM = "room";
const noSubscribe = () => () => {};

function Round({ bg, children }: { bg: string; children: React.ReactNode }) {
  return (
    <span className="grid h-[50px] w-[50px] place-items-center rounded-full text-white" style={{ background: bg }}>
      {children}
    </span>
  );
}

/**
 * Share on an article: a button that opens a sheet with members to send it to (in Messages),
 * WhatsApp, Facebook, the phone's own share menu, Copy link and Share to Forum.
 */
export function ArticleShare({ url, title, slug, canMessage, canForum }: { url: string; title: string; slug: string; canMessage: boolean; canForum: boolean }) {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [room, setRoom] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  // The phone's own share menu, where the browser has one.
  const canNative = useSyncExternalStore(noSubscribe, () => "share" in navigator, () => false);
  const sheet = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    sheet.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const show = () => {
    setOpen(true);
    setPicked([]);
    setResult(null);
    setCopied(false);
    if (canMessage && people === null)
      forwardTargets()
        .then((r) => {
          setPeople(r.people);
          setRoom(r.group);
        })
        .catch(() => setPeople([]));
  };

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 10 ? p : [...p, id]));
  const send = () =>
    start(async () => {
      const r = await shareArticle({ slug, to: picked.filter((x) => x !== ROOM), room: picked.includes(ROOM) });
      setResult(r.ok ? { ok: true, text: t.sent(r.sent ?? picked.length) } : { ok: false, text: r.message ?? copy.errors.generic });
      if (r.ok) setPicked([]);
    });

  const u = encodeURIComponent(url);
  const query = q.trim().toLowerCase();
  const list: Person[] = [...(room ? [{ id: ROOM, name: t.room, image: null }] : []), ...(people ?? [])].filter((p) => !query || p.name.toLowerCase().includes(query));

  return (
    <>
      <button type="button" onClick={show} aria-haspopup="dialog" className="af-btn af-ghost w-full gap-2">
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12v7.5h14V12" />
        </svg>
        {copy.articles.share}
      </button>
      {open && (
        <div className="af-layer" role="presentation">
          <button type="button" className="af-scrim" aria-label={t.close} onClick={() => setOpen(false)} />
          <div ref={sheet} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="af-sheet !px-0">
            <span className="af-grab" aria-hidden="true" />
            <h2 id={titleId} className="border-b border-line px-[18px] pb-2.5 font-serif text-[1.125rem]">
              {t.title}
            </h2>

            {canMessage && (
              <div className="border-b border-line pb-3">
                <label className="af-search mx-3.5 mt-3 !h-[38px]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="6.5" />
                    <path d="m16 16 4 4" />
                  </svg>
                  <span className="sr-only">{t.search}</span>
                  <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-mute/70" />
                </label>
                {people === null ? (
                  <p className="px-[18px] pt-4 text-[0.8125rem] text-mute">…</p>
                ) : list.length === 0 ? (
                  <p className="px-[18px] pt-4 text-[0.8125rem] text-mute">{query ? t.noMatch : t.noPeople}</p>
                ) : (
                  <ul className="mt-3 grid max-h-[13.5rem] grid-cols-4 gap-y-3 overflow-y-auto px-2.5">
                    {list.map((p) => {
                      const on = picked.includes(p.id);
                      return (
                        <li key={p.id}>
                          <button type="button" aria-pressed={on} onClick={() => toggle(p.id)} className="flex w-full flex-col items-center gap-1.5 text-[0.71875rem]">
                            <span className="relative">
                              {p.id === ROOM ? (
                                <Round bg="var(--color-ink)">
                                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2.5 20a5.5 5.5 0 0 1 11 0M15 14.5a5.5 5.5 0 0 1 6.5 5.5" />
                                  </svg>
                                </Round>
                              ) : (
                                <Avatar name={p.name} image={p.image} size={50} />
                              )}
                              {on && (
                                <span className="absolute -right-0.5 -bottom-0.5 grid h-[18px] w-[18px] place-items-center rounded-full border-2 border-ivory bg-tika text-paper" aria-hidden="true">
                                  <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                                  </svg>
                                </span>
                              )}
                            </span>
                            <span className="w-full px-1 text-center leading-tight">{p.id === ROOM ? p.name : p.name.split(" ")[0]}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {picked.length > 0 && (
                  <div className="px-3.5 pt-3">
                    <button type="button" disabled={pending} onClick={send} className="af-btn af-dark w-full disabled:opacity-60">
                      {pending ? t.sending : t.send(picked.length)}
                    </button>
                  </div>
                )}
                {result && (
                  <p role="status" className={`px-[18px] pt-2.5 text-[0.8125rem] ${result.ok ? "text-tika" : "text-error"}`}>
                    {result.text}
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-3.5 overflow-x-auto border-b border-line px-3.5 py-3">
              <a href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer" className="flex w-[58px] shrink-0 flex-col items-center gap-1.5 text-center text-[0.6875rem]">
                <Round bg="#25d366">
                  <b className="text-[1rem]">W</b>
                </Round>
                {t.whatsapp}
              </a>
              <a href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener noreferrer" className="flex w-[58px] shrink-0 flex-col items-center gap-1.5 text-center text-[0.6875rem]">
                <Round bg="#1877f2">
                  <b className="text-[1.0625rem]">f</b>
                </Round>
                {t.facebook}
              </a>
              {canNative && (
                <button type="button" onClick={() => navigator.share({ title, url }).catch(() => {})} className="flex w-[58px] shrink-0 flex-col items-center gap-1.5 text-center text-[0.6875rem]">
                  <Round bg="linear-gradient(45deg, #feda75, #fa7e1e, #d62976, #962fbf)">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 12h.01M12 12h.01M18 12h.01" />
                    </svg>
                  </Round>
                  {t.more}
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url);
                    setCopied(true);
                  } catch {}
                }}
                className="flex w-[58px] shrink-0 flex-col items-center gap-1.5 text-center text-[0.6875rem]"
              >
                <Round bg="var(--color-tika)">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 9h10v10H9zM5 15V5h10" />
                  </svg>
                </Round>
                <span aria-live="polite">{copied ? t.copied : t.copy}</span>
              </button>
            </div>

            {canForum && (
              <Link href={`/app/forum?share=${encodeURIComponent(slug)}`} className="flex items-center justify-between px-[18px] py-3.5 text-[0.84375rem] font-bold text-tika">
                {t.forum}
                <span className="text-mute" aria-hidden="true">
                  ›
                </span>
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
