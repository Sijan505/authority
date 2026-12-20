import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { formatDate } from "@/components/ArticleCard";
import { cycleLabels, formatNPR, packages, paymentMethods } from "@/config/pricing";
import { copy } from "@/content/copy";
import { requireOnboarded } from "@/lib/access";
import { db } from "@/lib/db";
import { memberNumberOf } from "@/lib/app";
import { JoinForm } from "./JoinForm";
import "./membership.css";

export const metadata: Metadata = { title: copy.join.heading };

const statusLabel = { PENDING: "Payment pending", VERIFIED: "Verified", REJECTED: "Rejected" } as const;
const statusPill = {
  PENDING: "bg-gold-pale text-ink",
  VERIFIED: "bg-[#e3efe3] text-[#2f6b3a]",
  REJECTED: "bg-tika/10 text-tika",
} as const;

export default async function MembershipPage() {
  const viewer = await requireOnboarded();
  // Admin accounts are never members: nothing to buy or renew here.
  if (viewer.staff) redirect("/dashboard");
  const t = copy.join;
  const member = viewer.plan === "PRO";

  const payments = await db.payment.findMany({
    where: { userId: viewer.user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, amount: true, method: true, reference: true, status: true, note: true, createdAt: true, subscription: true },
  });
  const pending = payments.some((p) => p.status === "PENDING");
  const number = member ? await memberNumberOf(viewer.user.id) : null;

  // How far through the current period the member is, for the bar on the cover card (yearly assumed when unknown).
  const periodDays = payments.find((p) => p.status === "VERIFIED")?.subscription.billingCycle === "MONTHLY" ? 30 : 365;
  const left = viewer.daysLeft ?? 0;
  const progress = member ? Math.max(4, Math.min(100, Math.round((left / periodDays) * 100))) : 0;

  return (
    <main className="mx-auto max-w-xl space-y-8 px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-intro">
        <p className="ed-kicker">{t.kicker}</p>
        <h1 className="mt-2">
          {member ? t.renewHeading : t.become} <em>{member ? t.renewEm : t.becomeEm}</em>
        </h1>
        <p>{t.pitch}</p>
      </header>

      {/* Members: the cover with status, days left and a bar for the time remaining. */}
      {member && (
      <section aria-labelledby="current-h" className="home-hero relative overflow-hidden rounded-[28px] p-6 sm:p-7">
        <h2 id="current-h" className="text-[0.6875rem] font-medium tracking-[0.2em] text-[#e9dcc0]/70 uppercase">
          {t.current}
        </h2>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <p className="font-serif text-[2.5rem] leading-none text-[#f7f2e8]">
            {member ? <em className="home-hero-name">{packages.PRO.name}</em> : t.notYet}
          </p>
          {member && viewer.daysLeft !== null && (
            <p className="text-right text-[#f7f2e8]">
              <span className="block font-serif text-[2rem] leading-none tabular-nums">{viewer.daysLeft}</span>
              <span className="text-[0.75rem] text-[#e9dcc0]/75">{t.daysLeftLabel(viewer.daysLeft)}</span>
            </p>
          )}
        </div>
        {member ? (
          <>
            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <div className={`h-full rounded-full ${viewer.showRenewal ? "bg-[#d9ac52]" : "bg-[#e2b65a]"}`} style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-3 text-[0.875rem] text-[#e9dcc0]/80">
              {viewer.showRenewal ? t.renewSoon : t.activeUntil} {formatDate(viewer.proExpiresAt)}
            </p>
          </>
        ) : null}
      </section>
      )}

      <section aria-label={member ? t.renewPro : t.upgradePro}>
        {pending ? (
          <div role="status" className="ed-card ed-stat-feature flex gap-4 p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold-pale text-tika" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" />
              </svg>
            </span>
            <div>
              <p className="font-medium">{t.pendingTitle}</p>
              <p className="mt-1 text-[0.9375rem] text-mute">{t.pendingBlock}</p>
            </div>
          </div>
        ) : (
          <JoinForm renew={member} name={viewer.user.name ?? ""} memberNo={number ? copy.app.memberNo(number) : ""} />
        )}
      </section>

      {payments.length > 0 && (
        <section aria-labelledby="history-h">
          <h2 id="history-h" className="mb-4 font-serif text-[1.75rem]">
            {t.history}
          </h2>
          <ul className="ed-card divide-y divide-line">
            {payments.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-4 px-4 py-4 sm:px-5">
                <div className="min-w-0">
                  <p className="font-medium">
                    {packages[p.subscription.package].name} · {cycleLabels[p.subscription.billingCycle]}
                  </p>
                  <p className="mt-0.5 text-[0.8125rem] text-mute">
                    {formatDate(p.createdAt)} · {paymentMethods[p.method].name}
                  </p>
                  {p.note && (
                    <p className="mt-2 text-[0.875rem] italic">
                      <span className="not-italic text-mute">{t.note}: </span>
                      {p.note}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-medium tabular-nums">{formatNPR(p.amount)}</p>
                  <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[0.75rem] font-medium ${statusPill[p.status]}`}>{statusLabel[p.status]}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
