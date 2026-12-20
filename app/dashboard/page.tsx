import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { NextEventTeaser } from "@/components/NextEventTeaser";
import { CoverStory, EditorialArticleCard, FacultyPanel, Masthead, StatCard, StatRow } from "@/components/editorial";
import { copy } from "@/content/copy";
import { fieldConfig } from "@/content/fields";
import { requireOnboarded, type Viewer } from "@/lib/access";
import { firstName, partOfDay } from "@/lib/app";
import { db } from "@/lib/db";
import { canSeeEvents } from "@/lib/events-server";
import { facultyComments, latestArticles, viewerStats } from "@/lib/editorial";
import { proStatus, type ProStatus } from "@/lib/membership";
import { liveOffersWhere } from "@/lib/queries";
import { cssVars } from "@/lib/css-vars";

export const metadata: Metadata = { title: copy.dashboard.home };

const today = () => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kathmandu" });

/**
 * The member dashboard: a greeting, three stat cards, the latest articles (all fields, or the
 * one picked in the sidebar) and the faculty comments panel. Every article is open to read;
 * faculty comments are for members (and admins), so contributors see a locked prompt to join.
 */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const viewer = await requireOnboarded();
  const t = copy.dashboard;
  const e = copy.editorial;
  const member = viewer.plan === "PRO";
  const unlocked = member || viewer.isAdmin;

  const slug = (await searchParams).field;
  const field = typeof slug === "string" ? await db.field.findUnique({ where: { slug } }) : null;
  const fieldId = field?.id;
  // Admins see every field's offers (or the field picked in the sidebar).
  const ownField = viewer.staff || (!!viewer.user.fieldId && (!field || field.id === viewer.user.fieldId));

  const [articles, comments, stats, offers, pro] = await Promise.all([
    latestArticles({ fieldId, take: 12 }),
    unlocked ? facultyComments({ fieldId, take: 6 }) : Promise.resolve([]),
    viewerStats(viewer, fieldId),
    // Partner offers stay with the member's own field.
    member && ownField ? db.offer.findMany({ where: liveOffersWhere(viewer.staff ? fieldId : viewer.user.fieldId!), orderBy: [{ venue: "asc" }, { createdAt: "desc" }] }) : Promise.resolve([]),
    proStatus(viewer.user.id, member),
  ]);
  const f = field ? fieldConfig(field.slug) : null;
  // Members see their own field's offers; admins the picked field's, or every field's.
  const offersField = viewer.staff ? field : viewer.user.field;
  const first = firstName(viewer.user.name);
  const [cover, ...rest] = articles;

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-8 lg:py-12">
      <Notices viewer={viewer} pro={pro} />
      {/* No membership yet: the next event, and the way to its ticket. */}
      {pro.state !== "pending" && !(await canSeeEvents(viewer)) && <NextEventTeaser />}

      <Masthead date={today()} greeting={copy.app.greetingPart(partOfDay())} name={first || undefined}>
        {f && field && (
          <p className="mt-3 max-w-2xl text-mute">
            <span className="field-tag mr-2 align-middle" style={cssVars({ "--tag": f.accent })}>
              {field.name}
            </span>
            {f.heroText}
          </p>
        )}
      </Masthead>

      <StatRow>
        <StatCard label={e.statNew} value={stats.newThisMonth} hint={e.statNewHint(field?.name ?? null)} />
        <StatCard label={e.statOwn} value={stats.ownArticles} hint={e.statOwnHint} href="/dashboard/articles" />
        <StatCard
          label={e.statPlan}
          value={viewer.staff ? e.planAdmin : member ? e.planMember : e.planContributor}
          hint={member && viewer.daysLeft !== null ? e.planDaysLeft(viewer.daysLeft) : viewer.staff ? copy.app.adminPanel : <span className="text-tika">{e.planUpgrade}</span>}
          href={viewer.staff ? "/admin" : "/dashboard/membership"}
          feature
        />
      </StatRow>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-12">
          <section aria-labelledby="latest-h">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="latest-h" className="font-serif text-[2rem] leading-tight">
                {field ? e.latestIn(field.name) : e.latest}
              </h2>
              <Link href="/dashboard/articles/new" className="btn btn-sm">
                {e.write}
              </Link>
            </div>
            {cover ? (
              <div className="mt-5 space-y-5">
                <CoverStory article={cover} />
                {rest.length > 0 && (
                  <ul className="grid gap-5 sm:grid-cols-2">
                    {rest.map((a) => (
                      <li key={a.id}>
                        <EditorialArticleCard article={a} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="mt-4 text-mute">{e.noArticles}</p>
            )}
          </section>

          {member && ownField && (offersField || viewer.staff) && (
            <section aria-labelledby="offers-h">
              <h2 id="offers-h" className="font-serif text-[2rem] leading-tight">
                {offersField ? fieldConfig(offersField.slug).offersTitle : t.allOffersTitle}
              </h2>
              <p className="mt-1 text-mute">{offersField ? fieldConfig(offersField.slug).offersIntro : t.allOffersIntro}</p>
              {offers.length ? (
                <ul className="ed-card mt-5 divide-y divide-line">
                  {offers.map((o) => (
                    <li key={o.id} className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-baseline sm:justify-between">
                      <span>
                        <span className="font-medium">{o.name}</span> <span className="text-mute">· {o.venue}</span>
                      </span>
                      <span className="text-tika">
                        {o.discountText}
                        {o.validUntil && (
                          <span className="text-[0.8125rem] text-mute">
                            {" "}
                            · {t.until} {formatDate(o.validUntil)}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-mute">{t.noOffers}</p>
              )}
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <FacultyPanel comments={comments} locked={!unlocked} />
        </aside>
      </div>
    </main>
  );
}

function Notices({ viewer, pro }: { viewer: Viewer; pro: ProStatus }) {
  const t = copy.dashboard;
  const member = viewer.plan === "PRO";
  if (!viewer.showRenewal && member) return null;
  const status = {
    pending: [t.pendingHeading, t.pendingBody],
    rejected: [t.rejectedHeading, t.rejectedBody],
    expired: [t.expiredHeading, t.expiredBody],
  }[pro.state as "pending" | "rejected" | "expired"];
  if (!status && !(viewer.showRenewal && viewer.daysLeft !== null)) return null;
  return (
    <div className="space-y-4">
      {status && (
        <div role="status" className="card">
          <p className="text-xl font-semibold text-brown">{status[0]}</p>
          <p>{status[1]}</p>
          {pro.note && (
            <p className="mt-2">
              <strong className="text-brown">{copy.join.note}:</strong> {pro.note}
            </p>
          )}
        </div>
      )}
      {viewer.showRenewal && viewer.daysLeft !== null && (
        <div role="status" className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xl font-semibold text-brown">{t.renewHeading(viewer.daysLeft)}</p>
            <p>
              {t.renewBody} {t.expires}: {formatDate(viewer.proExpiresAt)}
            </p>
          </div>
          <Link href="/dashboard/membership" className="btn btn-accent btn-sm shrink-0">
            {t.renewCta}
          </Link>
        </div>
      )}
    </div>
  );
}
