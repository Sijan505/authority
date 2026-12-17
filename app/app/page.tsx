import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { HomeB } from "@/components/HomeB";
import { SignInButton } from "@/components/AuthButtons";
import { LOGO_PATH } from "@/components/Decor";
import { InquiryButton } from "@/components/Inquiry";
import { MemberCard } from "@/components/MemberCard";
import { CoverStory, EditorialArticleCard, FacultyPanel, StatCard } from "@/components/editorial";
import { fieldConfig } from "@/content/fields";
import { SwipeRail } from "@/components/SwipeRail";
import { HOME_DESIGN } from "@/config/home";
import { issueDrop } from "@/config/site";
import { copy } from "@/content/copy";
import { requireAppAccess, sinceWhere, visibleSince } from "@/lib/access";
import { firstName, memberNumber, partOfDay } from "@/lib/app";
import { seesBrandCollabs } from "@/lib/brand-collab-access";
import { db } from "@/lib/db";
import { facultyComments, latestArticles, viewerStats } from "@/lib/editorial";
import { upcomingEvents } from "@/lib/events-server";
import { cardFor } from "@/lib/member-card";
import { photoUrl } from "@/lib/photo";
import { listFields } from "@/lib/queries";
import { cssVars } from "@/lib/css-vars";

export const metadata = { title: "Home" };

// Each world takes its colours from one of the website's fields (content/fields.ts), so the
// app uses the approved palette rather than copies of it.
const WORLD_FIELD: Record<string, string> = {
  dining: "food", // Gaas: warm amber
  stays: "hospitality", // Baas: olive gold
  kapas: "fashion", // Kapas: terracotta
  invitation: "bars", // deep wine
  "good-life": "travel", // stone
};
const WORLD_COLOURS = Object.fromEntries(Object.entries(WORLD_FIELD).map(([k, slug]) => [k, fieldConfig(slug)]));
const RADAR = fieldConfig("business");

const today = () => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kathmandu" });

/** A section heading in the serif, with an optional "See all"-style link on the right. */
function SectionTitle({ children, id, action }: { children: React.ReactNode; id?: string; action?: { href: string; label: string } }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 id={id} className="font-serif text-[1.5rem] leading-tight">
        {children}
      </h2>
      {action && (
        <Link href={action.href} className="shrink-0 text-[0.875rem] font-medium text-tika hover:underline">
          {action.label}
        </Link>
      )}
    </div>
  );
}

// Round shortcuts under the greeting, like a row of stories.
const SHORTCUTS = [
  { href: "/app/exchange", key: "exchange", d: "M7 7.5h11l-3-3M17 16.5H6l3 3" },
  { href: "/app/forum", key: "forum", d: "M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z" },
  { href: "/app/concierge", key: "concierge", d: "M12 3l2.4 5.6L20 9.3l-4.3 3.9 1.2 5.8L12 16.1 7.1 19l1.2-5.8L4 9.3l5.6-.7z" },
  { href: "/app/members", key: "members", d: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2.5 20a5.5 5.5 0 0 1 11 0M15 14.5a5.5 5.5 0 0 1 6.5 5.5" },
  { href: "/app/messages", key: "messages", d: "M3.5 12a8.5 8.5 0 1 1 3.6 6.9L3.5 20l1.1-3.4A8.4 8.4 0 0 1 3.5 12z" },
] as const;
// In place of Members once a brand collab is shown to the viewer (lib/brand-collab-access.ts).
const COLLABS_SHORTCUT = { href: "/app/brand-collabs", key: "collabs", d: "M4 8h16v11H4zM9 8V5.5h6V8M4 13h16" } as const;

type Viewer = Awaited<ReturnType<typeof requireAppAccess>>;
/** Place lists are open to anyone signed in; the other worlds are the Request Desk, for members. */
function tileHref(tile: (typeof copy.app.tiles)[number], viewer: Viewer | null, member: boolean) {
  if (tile.section) return viewer ? `/app/places/${tile.section}` : "/app/account";
  return member ? `/app/concierge?c=${encodeURIComponent(tile.category)}` : viewer ? "/dashboard/membership" : "/app/account";
}

function StarMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      <path d={LOGO_PATH} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** The app's home: greeting, membership card, the five worlds, reading, and what's coming up. */
export default async function AppHome() {
  const viewer = await requireAppAccess();
  const a = copy.app;
  const member = viewer?.plan === "PRO";
  const ed = copy.editorial;
  const [number, unread, card, stats, latest, comments, fields, collabs, events] = await Promise.all([
    memberNumber(viewer),
    viewer ? db.notification.count({ where: { userId: viewer.user.id, readAt: null, ...sinceWhere(visibleSince(viewer)) } }) : 0,
    cardFor(viewer),
    viewerStats(viewer),
    latestArticles({ take: 12 }),
    facultyComments({ take: 3 }),
    listFields(),
    seesBrandCollabs(viewer),
    // Variant B shows the next event; the calendar is for members and admins.
    HOME_DESIGN === "b" && viewer && (member || viewer.isAdmin) ? upcomingEvents(viewer.user.id, 1) : [],
  ]);
  const shortcuts = SHORTCUTS.map((sc) => (collabs && sc.key === "members" ? COLLABS_SHORTCUT : sc));
  // The member's own field first, then the rest, newest first.
  const own = viewer.user.fieldId;
  const reading = [...latest.filter((x) => x.fieldId === own), ...latest.filter((x) => x.fieldId !== own)].slice(0, 3);
  const avatar = viewer ? photoUrl(viewer.user) : null;
  const tier = !viewer ? a.tierGuest : viewer.staff ? copy.nav.admin : member ? a.tierMember : a.tierNotMember;
  const first = firstName(viewer?.user.name);
  const e = copy.home.issue.event;

  if (HOME_DESIGN === "b") {
    return (
      <HomeB
        date={today()}
        greeting={a.greetingPart(partOfDay())}
        first={first}
        tier={tier}
        member={member || !!viewer?.isAdmin}
        number={number}
        card={card}
        right={
          <div className="flex shrink-0 items-center gap-2.5">
            {viewer && (
              <Link href="/app/notifications" aria-label={unread > 0 ? `${copy.social.notifications} (${unread})` : copy.social.notifications} className="hb-bell">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
                </svg>
                {unread > 0 && <span className="hb-bell-dot" aria-hidden="true" />}
              </Link>
            )}
            <Link href="/app/account" aria-label={a.tabs.account} className="hb-avatar">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="grid h-full w-full place-items-center font-serif text-lg text-tika">{first.charAt(0) || "A"}</span>
              )}
            </Link>
          </div>
        }
        shortcuts={shortcuts}
        stats={stats}
        tiles={a.tiles.map((tile) => ({ tile, href: tileHref(tile, viewer, member) }))}
        fields={fields}
        ownFieldId={own ?? null}
        reading={reading}
        comments={comments}
        event={events[0] ?? null}
        join={!!viewer && !member && !viewer.isAdmin}
      />
    );
  }

  const right = (
    <div className="flex shrink-0 items-center gap-2">
      {viewer && (
        <Link href="/app/notifications" aria-label={copy.social.notifications} className="relative grid h-11 w-11 place-items-center rounded-full text-ink/75 hover:text-ink">
          <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
          </svg>
          {unread > 0 && (
            <span className="absolute top-1 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[0.5625rem] font-semibold text-[var(--brand-brown)]">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
      )}
      <Link href="/app/account" aria-label={a.tabs.account} className="block h-12 w-12 overflow-hidden rounded-full border border-gold/60 bg-gold-pale/40 p-0.5">
        <span className="block h-full w-full overflow-hidden rounded-full">
          {avatar ? (
            // Uploaded or Google profile photos; next/image would need their host configured.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <span className="grid h-full w-full place-items-center font-serif text-lg text-tika">{first.charAt(0) || "A"}</span>
          )}
        </span>
      </Link>
    </div>
  );

  return (
    <main>
      <AppHeader label={a.dashboard} right={right} />

      <div className="mx-auto max-w-xl px-5 pt-5 pb-12">
        {/* The cover: a dark card with the greeting, glowing red and gold, and the member's card tilted into it. */}
        <section aria-labelledby="hello-h" className="home-hero relative mb-6 overflow-hidden rounded-[28px] px-5 pt-6 pb-5">
          <p className="text-[0.6875rem] font-medium tracking-[0.2em] text-[#e9dcc0]/70 uppercase">{today()}</p>
          <h1 id="hello-h" className="mt-2 font-serif text-[2.5rem] leading-[1.02] tracking-[-0.01em] text-[#f7f2e8]">
            {a.greetingPart(partOfDay())}
            {first && (
              <>
                ,<br />
                <em className="home-hero-name">{first}</em>
              </>
            )}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[0.75rem] font-medium">
            <span className={`rounded-full px-2.5 py-1 ${member ? "bg-[#e2b65a] text-[#1d1b18]" : "bg-white/10 text-[#f7f2e8]"}`}>{tier}</span>
            {number && <span className="rounded-full bg-white/10 px-2.5 py-1 text-[#f7f2e8]">{a.memberNo(number)}</span>}
          </div>
          {card && (
            <Link href="/app/account#card" aria-label={a.card.heading} className="home-hero-card mx-auto mt-6 block max-w-[300px]">
              <MemberCard card={card} />
            </Link>
          )}
        </section>

        <nav aria-label={a.dashboard} className="mb-6 grid grid-cols-5 gap-1">
          {shortcuts.map((sc) => (
            <Link key={sc.key} href={sc.href} className="group flex min-w-0 flex-col items-center gap-1.5">
              <span className="block rounded-full p-[2.5px] ig-ring">
                <span className="grid h-[3.25rem] w-[3.25rem] place-items-center rounded-full border-2 border-ivory bg-paper text-ink transition-colors group-hover:text-tika">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={sc.d} />
                  </svg>
                </span>
              </span>
              <span className="w-full truncate text-center text-[0.6875rem]">{a.tabs[sc.key]}</span>
            </Link>
          ))}
        </nav>

        <div className="mb-10">
          {/* Membership and days left live in Account. */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard label={ed.statNew} value={stats.newThisMonth} hint={ed.statNewHint(null)} href="/fields" />
            <StatCard label={ed.statOwn} value={stats.ownArticles} hint={ed.statOwnHint} href="/dashboard/articles" />
          </div>
        </div>

        {!viewer && (
          <section className="ed-card mb-10 p-6">
            <p className="text-[0.625rem] font-semibold tracking-[0.24em] text-tika uppercase">{a.guest.kicker}</p>
            <h2 className="mt-2 font-serif text-[1.75rem] leading-tight font-light">{a.guest.heading}</h2>
            <p className="mt-2 text-mute">{a.guest.body}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <SignInButton label={a.guest.signIn} callbackUrl="/app" className="btn" />
              <InquiryButton className="btn btn-alt">{a.guest.register}</InquiryButton>
            </div>
          </section>
        )}


        {viewer && !member && !viewer.isAdmin && (
          <section className="ed-card ed-stat-feature mb-10 p-6">
            <h2 className="font-serif text-[1.5rem]">{a.join.heading}</h2>
            <p className="mt-2 text-mute">{a.join.body}</p>
            <Link href="/dashboard/membership" className="btn mt-5 w-full !rounded-full">
              {a.join.cta}
            </Link>
          </section>
        )}

        <section aria-labelledby="worlds-h" className="mb-10">
          <SectionTitle id="worlds-h">{a.forYou}</SectionTitle>
          <p className="-mt-2 mb-4 text-[0.9375rem] text-mute">{a.prompt}</p>
          <SwipeRail label={a.forYou}>
            {a.tiles.map((tile, i) => {
              const c = WORLD_COLOURS[tile.key];
              return (
                <Link
                  key={tile.key}
                  href={tileHref(tile, viewer, member)}
                  className="world-card group relative flex aspect-[4/5] w-[78%] max-w-[320px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl p-5"
                  style={cssVars({ "--tile-accent": c.accent, "--tile-tint": c.tint })}
                >
                  <div className="flex items-center justify-between text-[0.625rem] font-semibold tracking-[0.24em] uppercase">
                    <span>
                      {String(i + 1).padStart(2, "0")} · {tile.kicker}
                    </span>
                    <span className="opacity-60">
                      {i + 1} / {a.tiles.length}
                    </span>
                  </div>

                  <div className="grid flex-1 place-items-center">
                    {tile.deva ? (
                      <span lang="ne" className="font-deva text-[4.5rem] leading-none">
                        {tile.deva}
                      </span>
                    ) : (
                      <StarMark className="h-20 w-20" />
                    )}
                  </div>

                  <div>
                    <span className="world-rule mb-3 block h-px w-10" aria-hidden="true" />
                    <h3 className="font-serif text-[1.75rem] leading-tight font-light">{tile.title}</h3>
                    <p className="mt-1.5 text-[0.875rem] leading-snug opacity-80">{tile.body}</p>
                    <span className="mt-4 inline-flex items-center gap-2 text-[0.6875rem] font-semibold tracking-[0.2em] uppercase">
                      {tile.section ? copy.places.open : a.explore} <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
                    </span>
                  </div>
                </Link>
              );
            })}
          </SwipeRail>
        </section>

        <section aria-labelledby="read-h" className="mb-10">
          <SectionTitle id="read-h" action={{ href: "/fields", label: a.seeAll }}>
            {a.readHeading}
          </SectionTitle>
          <nav aria-label={ed.fields} className="swipe-rail -mx-5 mb-4 flex gap-2 overflow-x-auto px-5">
            {fields.map((f) => (
              <Link
                key={f.id}
                href={`/fields/${f.slug}`}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-gold-pale px-3.5 py-1.5 text-[0.8125rem] text-ink transition-colors hover:bg-line"
              >
                <span className="ed-dot" style={cssVars({ "--tag": fieldConfig(f.slug).accent })} aria-hidden="true" />
                {f.name}
              </Link>
            ))}
          </nav>
          {reading.length ? (
            <div className="space-y-3">
              <CoverStory article={reading[0]} />
              {reading.slice(1).map((x) => (
                <EditorialArticleCard key={x.id} article={x} compact />
              ))}
            </div>
          ) : (
            <p className="ed-card p-6 text-center text-mute">{ed.noArticles}</p>
          )}
          <Link href="/app/forum" className="ed-card ed-lift mt-3 flex items-center gap-3 p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold-pale text-tika">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z" />
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{a.tabs.forum}</span>
              <span className="block truncate text-[0.8125rem] text-mute">{a.forumBody}</span>
            </span>
            <span className="text-mute" aria-hidden="true">
              ›
            </span>
          </Link>
          <div className="mt-6">
            <FacultyPanel comments={comments} locked={false} />
          </div>
        </section>

        <section aria-labelledby="radar-h">
          <SectionTitle id="radar-h">{a.radar}</SectionTitle>
          <details className="ed-card group overflow-hidden">
            <summary className="block cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <div className="world-card relative grid h-40 place-items-center" style={cssVars({ "--tile-accent": RADAR.accent, "--tile-tint": RADAR.tint })}>
                <StarMark className="h-14 w-14" />
                <span className="absolute top-4 left-4 text-[0.625rem] font-semibold tracking-[0.24em] uppercase">{e.label}</span>
              </div>
              <div className="p-5">
                <h3 className="font-serif text-[1.75rem] leading-tight font-light">{e.name}</h3>
                <p className="mt-1 text-sm text-mute">{issueDrop.venue}</p>
                <span className="mt-4 inline-block text-[0.6875rem] font-semibold tracking-[0.2em] text-tika uppercase">
                  <span className="group-open:hidden">{a.viewEvent} →</span>
                  <span className="hidden group-open:inline">{a.hideEvent}</span>
                </span>
              </div>
            </summary>
            <div className="border-t border-line px-5 pt-4 pb-5">
              <p className="opacity-85">{e.body}</p>
              <p className="mt-3 text-sm tracking-[0.12em] uppercase opacity-70">
                {issueDrop.reserved === null ? e.seatsSoon(issueDrop.seats) : e.seatsOf(Math.min(issueDrop.reserved, issueDrop.seats), issueDrop.seats)}
              </p>
              <div className="mt-4">
                {member ? (
                  <Link href={`/app/concierge?c=${encodeURIComponent("Experiences")}`} className="btn btn-sm">
                    {copy.app.concierge.submit}
                  </Link>
                ) : (
                  <InquiryButton className="btn btn-sm">{e.cta}</InquiryButton>
                )}
              </div>
            </div>
          </details>
        </section>
      </div>
    </main>
  );
}
