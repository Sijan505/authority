"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { saveArticleFilter } from "@/app/actions/article-filter";
import { copy } from "@/content/copy";
import "./article-filter.css";

// The Articles filter: pick fields (their articles come first), optionally show only those.
// One form, two looks: the full Filter page (search and the switch) and a quick sheet over the
// list. Both save through app/actions/article-filter.ts, which keeps the choice on this device.

export type FilterField = { slug: string; name: string; count: number; hint: string; mark: string };

const t = copy.articles.filter;

function Rows({ fields, picked, toggle, variant }: { fields: FilterField[]; picked: Set<string>; toggle: (slug: string) => void; variant: "page" | "sheet" }) {
  return (
    <div className="af-list">
      {fields.map((f) => {
        const on = picked.has(f.slug);
        return (
          <label key={f.slug} className={`af-row ${on ? "af-on" : ""}`}>
            <span className="af-mark font-serif" aria-hidden="true">
              {f.mark}
            </span>
            <span className="min-w-0">
              <b className="block truncate">{f.name}</b>
              <span className="af-hint">{variant === "sheet" ? t.count(f.count) : f.hint}</span>
            </span>
            <span className="flex items-center gap-2">
              {variant === "page" && <span className="af-cnt">{f.count}</span>}
              <input type="checkbox" name="field" value={f.slug} checked={on} onChange={() => toggle(f.slug)} className="sr-only" />
              <span className="af-box" aria-hidden="true">
                {on && (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                )}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

/** How many articles the current picks show, and the summary text beside it. */
function useSummary(fields: FilterField[], picked: Set<string>, only: boolean, total: number) {
  const chosen = fields.filter((f) => picked.has(f.slug));
  const count = chosen.length && only ? chosen.reduce((n, f) => n + f.count, 0) : total;
  const names = chosen.map((f) => f.name).join(", ");
  return { count, note: chosen.length ? (only ? names : `${names} ${t.first}`) : "" };
}

/** The full Filter page (app/articles/filter). */
export function ArticleFilterPage({ fields, initial, total }: { fields: FilterField[]; initial: { fields: string[]; only: boolean }; total: number }) {
  const [picked, setPicked] = useState(() => new Set(initial.fields));
  const [only, setOnly] = useState(initial.only);
  const [q, setQ] = useState("");
  const switchId = useId();
  const toggle = (slug: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(slug)) n.delete(slug);
      else n.add(slug);
      return n;
    });
  const { count, note } = useSummary(fields, picked, only, total);
  const query = q.trim().toLowerCase();
  const visible = query ? fields.filter((f) => f.name.toLowerCase().includes(query)) : fields;

  return (
    <form action={saveArticleFilter}>
      <div className="af-bar">
        <Link href="/articles" className="af-nav">
          ‹ {t.back}
        </Link>
        <span className="font-serif text-[1rem]">{t.title}</span>
        <button
          type="button"
          className="af-nav af-gold-text"
          onClick={() => {
            setPicked(new Set());
            setOnly(false);
            setQ("");
          }}
        >
          {t.reset}
        </button>
      </div>

      <div className="mx-auto flex max-w-xl flex-col gap-3.5 px-[18px] pt-4 pb-6">
        <div>
          <p className="af-kick">{t.kicker}</p>
          <h1 className="af-title mt-1">
            {t.headingPre} <em>{t.headingEm}</em>
          </h1>
          <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-mute">{t.lede}</p>
        </div>

        <label className="af-search">
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4 4" />
          </svg>
          <span className="sr-only">{t.search}</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-mute/70" />
        </label>

        <div className="af-switch">
          <span>
            <label htmlFor={switchId} className="block text-[0.84375rem] font-semibold">
              {t.onlyMine}
            </label>
            <span className="mt-0.5 block text-[0.71875rem] leading-snug text-mute">{t.onlyMineHint}</span>
          </span>
          <input id={switchId} type="checkbox" role="switch" name="only" checked={only} onChange={(e) => setOnly(e.target.checked)} className="af-toggle" />
        </div>

        <div className="af-sec">
          <b>{t.fields}</b>
          <span>{t.selected(picked.size, fields.length)}</span>
        </div>
        {/* Search only hides rows; ticked fields that are hidden are still sent. */}
        {fields
          .filter((f) => picked.has(f.slug) && !visible.includes(f))
          .map((f) => (
            <input key={f.slug} type="hidden" name="field" value={f.slug} />
          ))}
        {visible.length ? <Rows fields={visible} picked={picked} toggle={toggle} variant="page" /> : <p className="py-4 text-center text-[0.875rem] text-mute">{t.noMatch}</p>}
      </div>

      <div className="af-foot">
        <div className="mx-auto max-w-xl">
          <p className="af-sum">
            <span>
              {t.showing} <b>{t.count(count)}</b>
            </span>
            <span className="truncate">{note}</span>
          </p>
          <div className="mt-2.5 flex gap-2.5">
            <Link href="/articles" className="af-btn af-ghost flex-1">
              {t.cancel}
            </Link>
            <button type="submit" className="af-btn af-gold flex-1">
              {t.apply}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

/** "Filter · 2" on the Articles list: a sheet over the list with the fields to tick. */
export function ArticleFilterSheet({ fields, initial, total }: { fields: FilterField[]; initial: { fields: string[]; only: boolean }; total: number }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(() => new Set(initial.fields));
  const sheet = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const toggle = (slug: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(slug)) n.delete(slug);
      else n.add(slug);
      return n;
    });
  const { count } = useSummary(fields, picked, initial.only, total);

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

  return (
    <>
      <button
        type="button"
        className="af-nav af-gold-text"
        aria-haspopup="dialog"
        onClick={() => {
          setPicked(new Set(initial.fields));
          setOpen(true);
        }}
      >
        {initial.fields.length ? t.openCount(initial.fields.length) : t.open}
      </button>
      {open && (
        <div className="af-layer" role="presentation">
          <button type="button" className="af-scrim" aria-label={copy.articles.shareSheet.close} onClick={() => setOpen(false)} />
          <div ref={sheet} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="af-sheet">
            <span className="af-grab" aria-hidden="true" />
            <form action={saveArticleFilter} className="flex flex-col gap-3.5">
              {initial.only && <input type="hidden" name="only" value="on" />}
              <h2 id={titleId} className="af-sheet-h">
                {t.sheetTitle}
                <span>{t.selectedShort(picked.size)}</span>
              </h2>
              <div className="max-h-[45vh] overflow-y-auto rounded-2xl">
                <Rows fields={fields} picked={picked} toggle={toggle} variant="sheet" />
              </div>
              <p className="af-sum">
                <span>
                  {t.showing} <b>{t.count(count)}</b>
                </span>
                <span className="flex gap-4">
                  <Link href="/articles/filter" className="af-gold-text font-bold">
                    {t.more}
                  </Link>
                  <button type="button" className="af-gold-text font-bold" onClick={() => setPicked(new Set())}>
                    {t.clearAll}
                  </button>
                </span>
              </p>
              <div className="flex gap-2.5">
                <button type="button" className="af-btn af-ghost flex-1" onClick={() => setOpen(false)}>
                  {t.cancel}
                </button>
                <button type="submit" className="af-btn af-gold flex-1">
                  {t.show(count)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
