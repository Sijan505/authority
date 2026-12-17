import Link from "next/link";
import { CoverPhoto } from "@/components/ArticleCard";
import { LOGO_PATH } from "@/components/Decor";
import { FacultyPanel, FieldArt } from "@/components/editorial";
import { cardNumber, validThru } from "@/components/MemberCard";
import { SwipeRail } from "@/components/SwipeRail";
import { issueDrop } from "@/config/site";
import { copy } from "@/content/copy";
import { cssVars } from "@/lib/css-vars";
import type { EditorialArticle, FacultyComment } from "@/lib/editorial";
import { EVENT_KINDS, formatEventDayLong, formatEventTime } from "@/lib/events";
import type { EventSummary } from "@/components/events";
import type { CardData } from "@/lib/member-card";
import "./home-b.css";

// The app home, Variant B (config/home.ts switches between this and the classic design):
// a dark hero with the greeting and the member card as a light ID card, round shortcuts, two
// stat cards, the worlds as a photo-style carousel, the latest stories with field tabs and a
// cover story, the forum and faculty, and the next event.

type Tile = (typeof copy.app.tiles)[number];
type Shortcut = { href: string; key: keyof typeof copy.app.tabs; d: string };

// Each world's card colours, light at the top to deep at the foot.
const TILE_BG: Record<string, string> = {
  dining: "linear-gradient(150deg, #e8c99a, #b5793d)",
  stays: "linear-gradient(150deg, #b7c8ce, #2f5566)",
  kapas: "linear-gradient(150deg, #d8d2c2, #5d5a4f)",
  invitation: "linear-gradient(150deg, #e3b9a8, #9b2226)",
  "good-life": "linear-gradient(150deg, #d9cfb8, #6b5d45)",
};

function Star({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d={LOGO_PATH}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Heading({
  id,
  children,
  action,
}: {
  id: string;
  children: React.ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className="hb-h2">
        {children}
      </h2>
      {action && (
        <Link href={action.href} className="hb-link shrink-0">
          {action.label}
        </Link>
      )}
    </div>
  );
}

/** The membership card as a light ID card: wordmark, name, number, valid thru, field and the QR. */
function IdCard({ card }: { card: CardData }) {
  const c = copy.app.card;
  const meta = [
    card.number ? { label: c.number, value: cardNumber(card.number) } : null,
    card.member && card.validUntil
      ? { label: c.validThru, value: validThru(card.validUntil) }
      : null,
    card.field ? { label: c.field, value: card.field } : null,
  ].filter(Boolean) as { label: string; value: string }[];
  return (
    <Link href="/app/account#card" aria-label={c.heading} className="hb-id">
      <div className="min-w-0 flex-1">
        <p className="hb-id-mark">
          <Star className="h-3.5 w-3.5" />
          {copy.brand.wordmark}
        </p>
        <p className="hb-id-name truncate">{card.name || copy.app.tierGuest}</p>
        {meta.length > 0 && (
          <dl className="hb-id-meta">
            {meta.map((m) => (
              <div key={m.label}>
                <dt>{m.label}</dt>
                <dd>{m.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {card.qr && (
        <div
          className="hb-id-qr"
          role="img"
          aria-label={c.qrLabel}
          dangerouslySetInnerHTML={{ __html: card.qr }}
        />
      )}
    </Link>
  );
}

/** An article's cover photo, or its field artwork in the same box. */
function Art({
  article,
  className,
  size,
  sizes,
}: {
  article: EditorialArticle;
  className: string;
  size: "sm" | "xl";
  sizes: string;
}) {
  const cover = article.photos[0];
  return cover ? (
    <CoverPhoto id={cover.id} sizes={sizes} className={className} />
  ) : (
    <FieldArt
      slug={article.field.slug}
      name={article.field.name}
      size={size}
      className={className}
    />
  );
}

export function HomeB({
  date,
  greeting,
  first,
  tier,
  member,
  number,
  card,
  right,
  shortcuts,
  stats,
  tiles,
  fields,
  ownFieldId,
  reading,
  comments,
  event,
  join,
}: {
  date: string;
  greeting: string;
  first: string;
  tier: string;
  member: boolean;
  number: number | null;
  card: CardData | null;
  right: React.ReactNode;
  shortcuts: readonly Shortcut[];
  stats: { newThisMonth: number; ownArticles: number };
  tiles: { tile: Tile; href: string }[];
  fields: { id: string; slug: string; name: string }[];
  ownFieldId: string | null;
  reading: EditorialArticle[];
  comments: FacultyComment[];
  /** The next event, for members and admins; otherwise the Issue Drop is shown. */
  event: EventSummary | null;
  /** Shown to signed-in people who aren't members yet. */
  join: boolean;
}) {
  const a = copy.app;
  const ed = copy.editorial;
  const e = copy.home.issue.event;
  const [cover, ...more] = reading;
  // The member's own field first and highlighted, then the rest.
  const tabs = [
    ...fields.filter((f) => f.id === ownFieldId),
    ...fields.filter((f) => f.id !== ownFieldId),
  ];

  return (
    <main className="hb">
      <header className="mx-auto flex max-w-xl items-start justify-between gap-4 px-[18px] pt-[calc(env(safe-area-inset-top)+1.25rem)]">
        <div className="min-w-0">
          <p className="wordmark-gradient font-serif text-[1.375rem] leading-none tracking-[0.3em]">
            {copy.brand.wordmark}
          </p>
          <p className="mt-2 text-[0.625rem] font-medium tracking-[0.28em] text-mute uppercase">
            {a.dashboard}
          </p>
        </div>
        {right}
      </header>

      <div className="mx-auto flex max-w-xl flex-col gap-6 px-[18px] pt-5 pb-12">
        <section aria-labelledby="hb-hello" className="hb-hero">
          <p className="hb-date">{date}</p>
          <h1 id="hb-hello" className="hb-h1">
            {greeting}
            {first && (
              <>
                ,<br />
                <em>{first}.</em>
              </>
            )}
          </h1>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <span className={`hb-chip ${member ? "hb-chip-gold" : ""}`}>
              {tier}
            </span>
            {number && <span className="hb-chip">{a.memberNo(number)}</span>}
          </div>
          {card && <IdCard card={card} />}
        </section>

        <nav aria-label={a.dashboard} className="grid grid-cols-5 gap-1.5">
          {shortcuts.map((sc) => (
            <Link key={sc.key} href={sc.href} className="hb-q group">
              <span className="hb-q-ring">
                <svg
                  viewBox="0 0 24 24"
                  className="h-[22px] w-[22px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={sc.d} />
                </svg>
              </span>
              <span className="w-full truncate text-center">
                {a.tabs[sc.key]}
              </span>
            </Link>
          ))}
        </nav>

        <div className="grid grid-cols-2 gap-2.5">
          <Link href="/fields" className="hb-stat">
            <small>{ed.statNew}</small>
            <b>{stats.newThisMonth}</b>
            <span>{ed.statNewHint(null)}</span>
          </Link>
          <Link href="/dashboard/articles" className="hb-stat">
            <small>{ed.statOwn}</small>
            <b>{stats.ownArticles}</b>
            <span>{ed.statOwnHint}</span>
          </Link>
        </div>

        {join && (
          <section className="hb-card p-5">
            <h2 className="hb-h2">{a.join.heading}</h2>
            <p className="mt-2 text-[0.875rem] text-mute">{a.join.body}</p>
            <Link href="/dashboard/membership" className="hb-btn mt-4">
              {a.join.cta}
            </Link>
          </section>
        )}

        <section aria-labelledby="hb-worlds">
          <Heading id="hb-worlds">{a.whereToGo}</Heading>
          <p className="mt-1 mb-4 text-[0.8125rem] text-mute">{a.prompt}</p>
          {/* SwipeRail bleeds 20px; the page padding is 18px. */}
          <div className="px-[2px]">
            <SwipeRail label={a.whereToGo}>
              {tiles.map(({ tile, href }, i) => (
                <Link
                  key={tile.key}
                  href={href}
                  className="hb-place group snap-start"
                  style={cssVars({ "--hb-place": TILE_BG[tile.key] })}
                >
                  <span className="hb-place-n">
                    {String(i + 1).padStart(2, "0")} · {tile.kicker}
                  </span>
                  {tile.deva ? (
                    <span
                      lang="ne"
                      className="font-deva text-[2.75rem] leading-none"
                    >
                      {tile.deva}
                    </span>
                  ) : (
                    <Star className="h-12 w-12" />
                  )}
                  <span>
                    <span className="hb-place-title">{tile.title}</span>
                    <span className="mt-1.5 line-clamp-3 block text-[0.8125rem] leading-snug opacity-90">
                      {tile.body}
                    </span>
                    <span className="hb-place-go">
                      {tile.section ? copy.places.open : a.explore}{" "}
                      <span aria-hidden="true">→</span>
                    </span>
                  </span>
                </Link>
              ))}
            </SwipeRail>
          </div>
        </section>

        <section aria-labelledby="hb-read" className="flex flex-col gap-3">
          <Heading id="hb-read" action={{ href: "/fields", label: a.seeAll }}>
            {a.readHeading}
          </Heading>
          <nav
            aria-label={ed.fields}
            className="swipe-rail -mx-[18px] flex gap-2 overflow-x-auto px-[18px]"
          >
            {tabs.map((f) => (
              <Link
                key={f.id}
                href={`/fields/${f.slug}`}
                className={`hb-tab ${f.id === ownFieldId ? "hb-tab-on" : ""}`}
              >
                {f.name}
              </Link>
            ))}
          </nav>
          {cover ? (
            <>
              <Link
                href={`/articles/${cover.slug}`}
                className="hb-card hb-feature group block overflow-hidden"
              >
                <span className="relative block">
                  <Art
                    article={cover}
                    size="xl"
                    sizes="(min-width: 640px) 576px, 100vw"
                    className="block h-[200px] w-full"
                  />
                  <span className="hb-feature-tag">{ed.cover}</span>
                </span>
                <span className="block px-[18px] pt-4 pb-[18px]">
                  <span className="hb-kicker">
                    {cover.field.name} · {ed.readTime(cover.minutes)}
                  </span>
                  <span className="hb-feature-title">{cover.title}</span>
                  {cover.excerpt && (
                    <span className="mt-2 line-clamp-3 block text-[0.8125rem] leading-relaxed text-mute">
                      {cover.excerpt}
                    </span>
                  )}
                  <span className="mt-3.5 flex items-center justify-between gap-3 border-t border-line pt-3 text-[0.75rem] text-mute">
                    <span className="truncate">
                      {ed.by} {cover.authorName}
                    </span>
                    <b className="hb-link shrink-0">{ed.readMore} →</b>
                  </span>
                </span>
              </Link>
              {more.map((x) => (
                <Link
                  key={x.id}
                  href={`/articles/${x.slug}`}
                  className="hb-card hb-row p-3"
                >
                  <Art
                    article={x}
                    size="sm"
                    sizes="64px"
                    className="h-16 w-16 shrink-0 rounded-[14px]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-serif text-[1.0625rem] leading-tight">
                      {x.title}
                    </span>
                    <span className="mt-1 block truncate text-[0.75rem] text-mute">
                      {x.field.name} · {ed.readTime(x.minutes)}
                    </span>
                  </span>
                  <span className="hb-arrow" aria-hidden="true">
                    ›
                  </span>
                </Link>
              ))}
            </>
          ) : (
            <p className="hb-card p-6 text-center text-mute">{ed.noArticles}</p>
          )}
        </section>

        <Link href="/app/forum" className="hb-card hb-row p-4">
          <span className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full bg-gold-pale text-tika">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold">
              {a.tabs.forum}
            </span>
            <span className="mt-0.5 block truncate text-[0.8125rem] text-mute">
              {a.forumBody}
            </span>
          </span>
          <span className="hb-arrow" aria-hidden="true">
            ›
          </span>
        </Link>

        <div className="hb-faculty">
          <FacultyPanel comments={comments} locked={false} />
        </div>

        <section aria-labelledby="hb-radar" className="flex flex-col gap-3">
          <Heading
            id="hb-radar"
            action={
              member ? { href: "/app/events", label: a.allEvents } : undefined
            }
          >
            {a.radar}
          </Heading>
          <article className="hb-card overflow-hidden">
            <div className="hb-event-art">
              <span>
                {event ? EVENT_KINDS[event.kind].label : a.firstEvent}
              </span>
              <Star className="h-16 w-16" />
            </div>
            <div className="px-[18px] pt-4 pb-[18px]">
              <h3 className="hb-h2">{event ? event.title : e.name}</h3>
              <p className="mt-1 text-[0.8125rem] text-mute">
                {event
                  ? [
                      [event.venue, event.city].filter(Boolean).join(", "),
                      `${formatEventDayLong(event.startsAt)} · ${formatEventTime(event.startsAt)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : issueDrop.venue}
              </p>
              {!event && (
                <p className="mt-3 text-[0.8125rem] leading-relaxed text-mute">
                  {e.body}
                </p>
              )}
              {member && (
                <div className="mt-3.5 flex gap-2">
                  <Link
                    href="/app/events"
                    className="hb-btn hb-btn-ghost flex-1"
                  >
                    {a.allEvents}
                  </Link>
                  {event ? (
                    <Link
                      href={`/app/events/${event.id}`}
                      className="hb-btn flex-1"
                    >
                      {a.viewEvent}
                    </Link>
                  ) : (
                    <Link
                      href={`/app/concierge?c=${encodeURIComponent("Experiences")}`}
                      className="hb-btn flex-1"
                    >
                      {copy.app.concierge.submit}
                    </Link>
                  )}
                </div>
              )}
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}
