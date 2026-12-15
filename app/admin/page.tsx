import Link from "next/link";
import { after } from "next/server";
import { Avatar } from "@/components/Avatar";
import { helpOptions, perks } from "@/config/site";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { checkDbStorage } from "@/lib/db-usage";
import { photoUrl } from "@/lib/photo";
import { BarList, DailyBars } from "./charts";

const TZ = "Asia/Kathmandu";
const DAY = 86_400_000;
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD
const npr = (n: number) => `NPR ${n.toLocaleString("en-IN")}`;

export default async function AdminDashboard() {
  await requireAdmin();
  // Also checked daily by /api/cron/db-usage; an admin visit catches it sooner. Never raises twice.
  after(() => checkDbStorage().catch((err) => console.error("[db-usage] check", err)));
  const now = new Date();
  const since7 = new Date(now.getTime() - 7 * DAY);
  const since14 = new Date(now.getTime() - 14 * DAY);
  const since30 = new Date(now.getTime() - 30 * DAY);
  const activePro = { package: "PRO" as const, status: "ACTIVE" as const, startsAt: { lte: now }, expiresAt: { gt: now } };

  const [
    totalUsers,
    onboarded,
    new7,
    newPrev7,
    proActive,
    proPending,
    pendingPayments,
    openReports,
    openProblems,
    suspended,
    revenue30,
    daily,
    byField,
    byCity,
    fields,
    helpBuild,
    perkRows,
    comments30,
    posts30,
    published,
    recent,
  ] = await Promise.all([
    // Members only: admin accounts are left out of every count.
    db.user.count({ where: { role: "MEMBER" } }),
    db.user.count({ where: { role: "MEMBER", onboardedAt: { not: null } } }),
    db.user.count({ where: { role: "MEMBER", createdAt: { gte: since7 } } }),
    db.user.count({ where: { role: "MEMBER", createdAt: { gte: since14, lt: since7 } } }),
    db.user.count({ where: { role: "MEMBER", subscriptions: { some: activePro } } }),
    db.subscription.count({ where: { package: "PRO", status: "PENDING_PAYMENT" } }),
    db.payment.count({ where: { status: "PENDING" } }),
    db.report.count({ where: { status: "OPEN" } }),
    db.problemReport.count({ where: { status: "OPEN" } }),
    db.user.count({ where: { role: "MEMBER", status: "SUSPENDED" } }),
    db.payment.aggregate({ _sum: { amount: true }, where: { status: "VERIFIED", verifiedAt: { gte: since30 } } }),
    db.$queryRaw<{ day: string; n: number }[]>`
      SELECT to_char(created_at AT TIME ZONE 'UTC' AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day, count(*)::int AS n
      FROM users WHERE role = 'MEMBER' AND created_at >= ${since30} GROUP BY 1`,
    db.user.groupBy({ by: ["fieldId"], _count: { _all: true }, where: { onboardedAt: { not: null } } }),
    db.user.groupBy({ by: ["city"], _count: { _all: true }, where: { onboardedAt: { not: null } } }),
    db.field.findMany({ orderBy: { position: "asc" } }),
    db.application.groupBy({ by: ["helpBuild"], _count: { _all: true } }),
    db.$queryRaw<{ perk: string; n: number }[]>`
      SELECT unnest(perks) AS perk, count(*)::int AS n FROM applications GROUP BY 1`,
    db.comment.count({ where: { createdAt: { gte: since30 }, removedAt: null } }),
    db.discussionPost.count({ where: { createdAt: { gte: since30 }, removedAt: null } }),
    db.article.count({ where: { status: "PUBLISHED" } }),
    db.user.findMany({
      where: { role: "MEMBER" },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        image: true,
        photoUpdatedAt: true,
        city: true,
        createdAt: true,
        onboardedAt: true,
        status: true,
        field: { select: { name: true } },
        subscriptions: { where: activePro, select: { id: true }, take: 1 },
      },
    }),
  ]);

  // 30 days of sign-ups, zero-filled, in Nepal time.
  const dailyMap = new Map(daily.map((r) => [r.day, r.n]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const date = dayKey(new Date(now.getTime() - (29 - i) * DAY));
    return { date, count: dailyMap.get(date) ?? 0 };
  });
  const signups30 = days.reduce((s, d) => s + d.count, 0);

  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const trend = new7 - newPrev7;
  const fieldCount = new Map(byField.map((r) => [r.fieldId, r._count._all]));
  const helpMap = new Map(helpBuild.map((r) => [r.helpBuild, r._count._all]));
  const perkMap = new Map(perkRows.map((r) => [r.perk, r.n]));
  const applications = helpBuild.reduce((s, r) => s + r._count._all, 0);

  const stats = [
    {
      label: "Total members",
      value: totalUsers.toLocaleString(),
      note: `${onboarded} finished setup (${pct(onboarded, totalUsers)}%)`,
      icon: "people",
    },
    {
      label: "New this week",
      value: new7.toLocaleString(),
      note: "vs the week before",
      trend,
      icon: "spark",
    },
    {
      label: "Active members",
      value: proActive.toLocaleString(),
      note: `${pct(proActive, onboarded)}% of people who finished setup`,
      icon: "badge",
    },
    {
      label: "Revenue · 30 days",
      value: npr(revenue30._sum.amount ?? 0),
      note: "Verified membership payments",
      icon: "coin",
    },
  ] as const;

  const attention = [
    { label: "Payments waiting for approval", hint: "Check and verify or reject", value: pendingPayments, href: "/admin/payments" },
    { label: "Open reports to moderate", hint: "Comments and posts members flagged", value: openReports, href: "/admin/moderation" },
    { label: "Problems members reported", hint: "From Account → Report a problem", value: openProblems, href: "/admin/problems" },
    { label: "Suspended members", hint: "Accounts that can't sign in", value: suspended, href: "/admin/members?status=suspended" },
  ];
  const toDo = attention.filter((a) => a.value > 0).length;

  const funnel = [
    { label: "Accounts created", value: totalUsers },
    { label: "Finished setup", value: onboarded },
    { label: "Paid or payment sent", value: proPending + proActive },
    { label: "Active members", value: proActive },
  ];

  const today = now.toLocaleDateString("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const last7 = days.slice(-7).reduce((s, d) => s + d.count, 0);
  const best = days.reduce((a, d) => (d.count > a.count ? d : a), days[0]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">{today}</p>
          <h1 className="mt-1">Dashboard</h1>
          <p className="mt-1 text-mute">Members, approvals and activity, in Nepal time. Updated on every visit.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="https://vercel.com/authority6/authority/analytics" target="_blank" rel="noreferrer" className="btn-ghost inline-flex gap-2">
            <Icon name="chart" />
            Website traffic
          </a>
          {pendingPayments > 0 && (
            <Link href="/admin/payments" className="btn btn-sm">
              Review {pendingPayments} payment{pendingPayments === 1 ? "" : "s"}
            </Link>
          )}
        </div>
      </div>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label} className="card dash-kpi">
            <div className="flex items-start justify-between gap-3">
              <p className="pay-eyebrow">{s.label}</p>
              <span aria-hidden className="dash-kpi-icon">
                <Icon name={s.icon} />
              </span>
            </div>
            <p className="mt-3 text-[1.875rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{s.value}</p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-mute">
              {"trend" in s && (
                <span className={`dash-trend ${s.trend > 0 ? "dash-trend-up" : s.trend < 0 ? "dash-trend-down" : ""}`}>
                  {s.trend > 0 ? "▲" : s.trend < 0 ? "▼" : "•"} {s.trend === 0 ? "No change" : Math.abs(s.trend)}
                </span>
              )}
              {s.note}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="signups" className="card">
          <div className="dash-head">
            <div>
              <h2 id="signups">Sign-ups</h2>
              <p className="text-sm text-mute">New accounts per day, last 30 days</p>
            </div>
            <dl className="dash-mini">
              <div>
                <dt>30 days</dt>
                <dd>{signups30}</dd>
              </div>
              <div>
                <dt>7 days</dt>
                <dd>{last7}</dd>
              </div>
              <div>
                <dt>Best day</dt>
                <dd>{best.count}</dd>
              </div>
            </dl>
          </div>
          <div className="mt-5">
            <DailyBars days={days} label={`Daily sign-ups over the last 30 days, ${signups30} in total`} />
          </div>
        </section>

        <section aria-labelledby="attention" className="card">
          <div className="dash-head">
            <h2 id="attention">Needs attention</h2>
            <span className={`pay-status ${toDo ? "adm-badge-gold" : "pay-status-ok"}`}>{toDo ? `${toDo} to do` : "All clear"}</span>
          </div>
          <ul className="mt-4 space-y-2">
            {attention.map((a) => (
              <li key={a.label}>
                <Link href={a.href} className={`dash-task ${a.value > 0 ? "dash-task-on" : ""}`}>
                  <span className="min-w-0">
                    <span className="block font-medium text-ink">{a.label}</span>
                    <span className="block text-xs text-mute">{a.hint}</span>
                  </span>
                  <span className="dash-task-count">{a.value}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section aria-labelledby="funnel" className="card">
          <div className="dash-head">
            <div>
              <h2 id="funnel">Member journey</h2>
              <p className="text-sm text-mute">How far people get, out of every account.</p>
            </div>
          </div>
          <ol className="dash-funnel mt-4">
            {funnel.map((f, i) => (
              <li key={f.label}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex items-center gap-2 text-ink">
                    <span className="dash-step">{i + 1}</span>
                    {f.label}
                  </span>
                  <span className="tabular-nums text-ink">
                    <b className="font-semibold">{f.value}</b>
                    <span className="ml-1 text-xs text-mute">{pct(f.value, totalUsers)}%</span>
                  </span>
                </div>
                <div className="dash-track mt-2">
                  <div className="dash-fill" style={{ width: `${totalUsers ? Math.max(2, (f.value / totalUsers) * 100) : 0}%` }} />
                </div>
                {i > 0 && funnel[i - 1].value > 0 && (
                  <p className="mt-1 text-xs text-mute">{pct(f.value, funnel[i - 1].value)}% of the step before</p>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="activity" className="card">
          <div className="dash-head">
            <div>
              <h2 id="activity">Activity</h2>
              <p className="text-sm text-mute">What members did in the last 30 days.</p>
            </div>
          </div>
          <dl className="adm-facts mt-4">
            {[
              ["Comments", comments30, "Last 30 days"],
              ["Discussion posts", posts30, "Last 30 days"],
              ["Published articles", published, "All time"],
            ].map(([k, v, n]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{v}</dd>
                <p className="text-xs text-mute">{n}</p>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="by-field" className="card">
          <div className="dash-head">
            <h2 id="by-field">Members by field</h2>
            <span className="text-sm text-mute">{onboarded} set up</span>
          </div>
          <BarList rows={fields.map((f) => ({ label: f.name, value: fieldCount.get(f.id) ?? 0 }))} total={onboarded} empty="No members have finished setup yet." />
        </section>

        <section aria-labelledby="by-city" className="card">
          <div className="dash-head">
            <h2 id="by-city">Members by city</h2>
            <span className="text-sm text-mute">{onboarded} set up</span>
          </div>
          <BarList
            rows={byCity.map((c) => ({ label: c.city ?? "Not set", value: c._count._all })).sort((a, b) => b.value - a.value)}
            total={onboarded}
            empty="No members have finished setup yet."
          />
        </section>
      </div>

      <section aria-labelledby="signals" className="mt-6 card">
        <div className="dash-head">
          <div>
            <h2 id="signals">Founding-member signals</h2>
            <p className="text-sm text-mute">
              Answers from the setup questions, across {applications} member{applications === 1 ? "" : "s"}.
            </p>
          </div>
        </div>
        <div className="mt-2 grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="pay-eyebrow mt-4">Wants to help build</h3>
            <BarList rows={helpOptions.map((o) => ({ label: o, value: helpMap.get(o) ?? 0 }))} total={applications} />
          </div>
          <div>
            <h3 className="pay-eyebrow mt-4">Perks that matter most</h3>
            <BarList rows={perks.map((o) => ({ label: o, value: perkMap.get(o) ?? 0 })).sort((a, b) => b.value - a.value)} total={applications} />
          </div>
        </div>
      </section>

      <section aria-labelledby="recent" className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="recent" className="text-xl">
            Newest members
          </h2>
          <Link href="/admin/members" className="adm-manage">
            All members
            <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="m8 5 5 5-5 5" />
            </svg>
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="mt-3 text-mute">No members yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="table-admin adm-roster w-full min-w-[36rem]">
              <thead>
                <tr>
                  <th scope="col">Member</th>
                  <th scope="col">Field</th>
                  <th scope="col">City</th>
                  <th scope="col">Joined</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((u) => {
                  const badge =
                    u.status === "SUSPENDED"
                      ? { cls: "pay-status-no", text: "Suspended" }
                      : u.subscriptions.length
                        ? { cls: "pay-status-ok", text: "Member" }
                        : u.onboardedAt
                          ? { cls: "adm-badge-gold", text: "Signed up" }
                          : { cls: "adm-badge-mute", text: "Setup not finished" };
                  return (
                    <tr key={u.id}>
                      <td>
                        <Link href={`/admin/members/${u.id}`} className="flex items-center gap-3">
                          <Avatar name={u.name} image={photoUrl(u)} size={36} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-ink">{u.name ?? "—"}</span>
                            <span className="block truncate text-xs text-mute">
                              {u.username ? `@${u.username}` : u.email.endsWith("@member.invalid") ? "No app login" : u.email}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td>{u.field?.name ?? <span className="text-mute">—</span>}</td>
                      <td>{u.city ?? <span className="text-mute">—</span>}</td>
                      <td className="whitespace-nowrap text-mute">
                        {u.createdAt.toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" })}
                      </td>
                      <td>
                        <span className={`pay-status ${badge.cls}`}>{badge.text}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/** Line icons for the dashboard tiles and buttons. */
function Icon({ name }: { name: "people" | "spark" | "badge" | "coin" | "chart" }) {
  const paths = {
    people: (
      <>
        <circle cx="7.5" cy="7" r="2.8" />
        <path d="M2.5 16c.6-2.8 2.6-4.3 5-4.3s4.4 1.5 5 4.3" />
        <circle cx="14" cy="7.5" r="2.2" />
        <path d="M13.5 11.7c2 .1 3.5 1.4 4 3.8" />
      </>
    ),
    spark: <path d="M10 2.5 11.8 8.2 17.5 10l-5.7 1.8L10 17.5l-1.8-5.7L2.5 10l5.7-1.8z" />,
    badge: (
      <>
        <rect x="3" y="4.5" width="14" height="11" rx="2" />
        <circle cx="7.5" cy="9.5" r="1.8" />
        <path d="M11 8.5h3.5M11 11h3.5M5 13h5" />
      </>
    ),
    coin: (
      <>
        <circle cx="10" cy="10" r="7" />
        <path d="M12.2 7.4c-.4-.7-1.2-1.1-2.2-1.1-1.3 0-2.2.7-2.2 1.7 0 2.4 4.6 1.3 4.6 3.9 0 1-1 1.8-2.4 1.8-1.1 0-2-.5-2.4-1.3M10 5v1.3M10 13.7V15" />
      </>
    ),
    chart: <path d="M3 16.5h14M5.5 13.5v-3M9 13.5v-7M12.5 13.5v-5M16 13.5V4.5" />,
  };
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}
