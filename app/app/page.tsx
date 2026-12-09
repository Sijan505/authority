import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { SignInButton } from "@/components/AuthButtons";
import { LOGO_PATH } from "@/components/Decor";
import { InquiryButton } from "@/components/Inquiry";
import { MemberCard } from "@/components/MemberCard";
import { EditorialArticleCard, FacultyPanel, StatCard, StatRow } from "@/components/editorial";
import { fieldConfig } from "@/content/fields";
import { SwipeRail } from "@/components/SwipeRail";
import { issueDrop } from "@/config/site";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { firstName, memberNumber, partOfDay } from "@/lib/app";
import { db } from "@/lib/db";
import { facultyComments, latestArticles, viewerStats } from "@/lib/editorial";
import { cardFor } from "@/lib/member-card";
import { photoUrl } from "@/lib/photo";
import { listFields } from "@/lib/queries";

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

/** A numbered section title with a hairline, like a magazine's contents. */
function SectionTitle({ n, children, id }: { n: number; children: React.ReactNode; id?: string }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="font-serif text-[0.9375rem] text-tika tabular-nums">{String(n).padStart(2, "0")}</span>
      <h2 id={id} className="text-[0.6875rem] font-semibold tracking-[0.28em] whitespace-nowrap uppercase">
        {children}
      </h2>
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
    </div>
  );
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
  const [number, unread, card, stats, latest, comments, fields] = await Promise.all([
    memberNumber(viewer),
    viewer ? db.notification.count({ where: { userId: viewer.user.id, readAt: null } }) : 0,
    cardFor(viewer),
    viewerStats(viewer),
    latestArticles({ take: 12 }),
    facultyComments({ take: 3 }),
    listFields(),
  ]);
  // The member's own field first, then the rest, newest first.
  const own = viewer.user.fieldId;
  const reading = [...latest.filter((x) => x.fieldId === own), ...latest.filter((x) => x.fieldId !== own)].slice(0, 3);
  const avatar = viewer ? photoUrl(viewer.user) : null;
  const tier = !viewer ? a.tierGuest : member ? a.tierMember : a.tierNotMember;
  const first = firstName(viewer?.user.name);
  const e = copy.home.issue.event;
  let section = 0;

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
      <AppHeader label={a.dashboard} right={right}>
        <p className="mt-6 text-[0.6875rem] tracking-[0.22em] text-mute uppercase">{today()}</p>
        <h1 className="mt-2 font-serif text-[2.125rem] leading-[1.08] font-light">
          {a.greetingPart(partOfDay())}
          {first && (
            <>
              ,<br />
              <em className="text-tika">{first}</em>
            </>
          )}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[0.625rem] font-semibold tracking-[0.18em] uppercase">
          <span className="rounded-full border border-tika/60 px-2.5 py-1 text-tika">{tier}</span>
          {number && <span className="rounded-full border border-line px-2.5 py-1 text-mute">{a.memberNo(number)}</span>}
        </div>
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-8 pb-12">
        <div className="mb-12">
          <StatRow>
            <StatCard label={ed.statNew} value={stats.newThisMonth} hint={ed.statNewHint(null)} href="/app/discover" />
            <StatCard label={ed.statOwn} value={stats.ownArticles} hint={ed.statOwnHint} href="/dashboard/articles" />
            <StatCard
              label={ed.statPlan}
              value={member ? ed.planMember : viewer.isAdmin ? ed.planAdmin : ed.planContributor}
              hint={member && viewer.daysLeft !== null ? ed.planDaysLeft(viewer.daysLeft) : undefined}
              href="/app/account"
              feature
            />
          </StatRow>
        </div>

        {!viewer && (
          <section className="mb-10 border border-gold/50 bg-paper/70 p-6">
            <p className="text-[0.625rem] font-semibold tracking-[0.24em] text-tika uppercase">{a.guest.kicker}</p>
            <h2 className="mt-2 font-serif text-[1.75rem] leading-tight font-light">{a.guest.heading}</h2>
            <p className="mt-2 text-mute">{a.guest.body}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <SignInButton label={a.guest.signIn} callbackUrl="/app" className="btn" />
              <InquiryButton className="btn btn-alt">{a.guest.register}</InquiryButton>
            </div>
          </section>
        )}

        {card && (
          <section aria-labelledby="card-h" className="mb-12">
            <SectionTitle n={++section} id="card-h">
              {a.card.heading}
            </SectionTitle>
            <Link href="/app/account#card" className="block" aria-label={a.card.heading}>
              <MemberCard card={card} />
            </Link>
            <p className="mt-3 text-center text-sm text-mute">{card.qr ? a.card.hint : a.card.notMember}</p>
          </section>
        )}

        {viewer && !member && (
          <section className="app-panel mb-12 border border-gold/40 bg-gold-pale/30 p-6 text-ink">
            <h2 className="font-serif text-[1.5rem] font-light">{a.join.heading}</h2>
            <p className="mt-2 opacity-80">{a.join.body}</p>
            <Link href="/dashboard/membership" className="btn mt-5">
              {a.join.cta}
            </Link>
          </section>
        )}

        <section aria-labelledby="worlds-h" className="mb-12">
          <SectionTitle n={++section} id="worlds-h">
            {a.forYou}
          </SectionTitle>
          <p className="-mt-2 mb-5 font-serif text-[1.25rem] leading-snug font-light italic">{a.prompt}</p>
          <SwipeRail label={a.forYou}>
            {a.tiles.map((tile, i) => {
              const c = WORLD_COLOURS[tile.key];
              return (
                <Link
                  key={tile.key}
                  href={
                    // Place lists are open to anyone signed in; the other worlds are the Request Desk, for members.
                    tile.section
                      ? viewer
                        ? `/app/places/${tile.section}`
                        : "/app/account"
                      : member
                        ? `/app/concierge?c=${encodeURIComponent(tile.category)}`
                        : viewer
                          ? "/dashboard/membership"
                          : "/app/account"
                  }
                  className="world-card group relative flex aspect-[4/5] w-[78%] max-w-[320px] shrink-0 snap-start flex-col justify-between overflow-hidden p-5"
                  style={{ "--tile-accent": c.accent, "--tile-tint": c.tint } as React.CSSProperties}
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

        <section aria-labelledby="read-h" className="mb-12">
          <SectionTitle n={++section} id="read-h">
            {a.readHeading}
          </SectionTitle>
          {/* The fields, as a strip: the phone's version of the dashboard's sidebar. */}
          <nav aria-label={ed.fields} className="swipe-rail -mx-5 mb-5 flex gap-2 overflow-x-auto px-5">
            {fields.map((f) => (
              <Link
                key={f.id}
                href={`/app/discover?field=${f.slug}`}
                className="field-tag py-1"
                style={{ "--tag": fieldConfig(f.slug).accent } as React.CSSProperties}
              >
                {f.name}
              </Link>
            ))}
          </nav>
          {reading.length ? (
            <ul className="space-y-3">
              {reading.map((x) => (
                <li key={x.id}>
                  <EditorialArticleCard article={x} compact />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-mute">{ed.noArticles}</p>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[0.875rem]">
            <Link href="/app/discover" className="text-tika hover:underline">
              {ed.seeAll}
            </Link>
            <Link href="/app/forum" className="text-mute hover:text-ink">
              {a.tabs.forum} →
            </Link>
          </div>
          <div className="mt-8">
            <FacultyPanel comments={comments} locked={false} />
          </div>
        </section>

        <section aria-labelledby="radar-h">
          <SectionTitle n={++section} id="radar-h">
            {a.radar}
          </SectionTitle>
          <details className="app-panel group overflow-hidden border border-gold/40 bg-paper/70 text-ink">
            <summary className="block cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <div className="world-card relative grid h-36 place-items-center" style={{ "--tile-accent": RADAR.accent, "--tile-tint": RADAR.tint } as React.CSSProperties}>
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
