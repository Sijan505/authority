import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { JoinForm } from "@/app/dashboard/membership/JoinForm";
import { cycleLabels, formatNPR, packages, paymentMethods } from "@/config/pricing";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { ReviewPaymentForm } from "../forms";

const paymentSelect = {
  id: true,
  amount: true,
  method: true,
  reference: true,
  status: true,
  note: true,
  createdAt: true,
  verifiedAt: true,
  screenshotType: true,
  userId: true,
  user: { select: { name: true, email: true, contact: true, field: { select: { name: true } } } },
  verifiedBy: { select: { name: true, email: true } },
  subscription: { select: { package: true, billingCycle: true, startsAt: true, expiresAt: true } },
} as const;

const DAY = 24 * 60 * 60 * 1000;

function initials(name: string) {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function waitingFor(since: Date, now: Date) {
  const hours = Math.floor((now.getTime() - since.getTime()) / (60 * 60 * 1000));
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default async function AdminPayments() {
  await requireAdmin();
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * DAY);
  const [pending, reviewed, verified30, rejected30, verifiedAll] = await Promise.all([
    db.payment.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, select: paymentSelect }),
    db.payment.findMany({ where: { status: { not: "PENDING" } }, orderBy: { verifiedAt: "desc" }, take: 30, select: paymentSelect }),
    db.payment.aggregate({ where: { status: "VERIFIED", verifiedAt: { gte: since30 } }, _sum: { amount: true }, _count: true }),
    db.payment.count({ where: { status: "REJECTED", verifiedAt: { gte: since30 } } }),
    db.payment.aggregate({ where: { status: "VERIFIED" }, _sum: { amount: true }, _count: true }),
  ]);
  const pendingTotal = pending.reduce((sum, p) => sum + p.amount, 0);

  const stats = [
    {
      label: "Awaiting review",
      value: String(pending.length),
      note: pending.length ? `${formatNPR(pendingTotal)} in total` : "All caught up",
      highlight: pending.length > 0,
    },
    {
      label: "Verified · 30 days",
      value: formatNPR(verified30._sum.amount ?? 0),
      note: `${verified30._count} payment${verified30._count === 1 ? "" : "s"}`,
    },
    { label: "Rejected · 30 days", value: String(rejected30), note: "Sent back to the member" },
    {
      label: "Verified · all time",
      value: formatNPR(verifiedAll._sum.amount ?? 0),
      note: `${verifiedAll._count} payment${verifiedAll._count === 1 ? "" : "s"}`,
    },
  ];

  return (
    <>
      <h1>Payments</h1>
      <p className="max-w-3xl text-mute">
        Check each payment in the bank statement before verifying. Verifying activates the membership
        (monthly = 30 days, yearly = 365 days). A renewal starts when the member&apos;s current period of the same package
        ends; a first payment starts the membership immediately.
      </p>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label} className={`card pay-stat ${s.highlight ? "pay-stat-alert" : ""}`}>
            <p className="pay-eyebrow">{s.label}</p>
            <p className="mt-2 text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{s.value}</p>
            <p className="mt-2 text-sm text-mute">{s.note}</p>
          </li>
        ))}
      </ul>

      {/* The members' payment form exactly as they see it on /dashboard/membership, with sending turned off. */}
      <details className="card mt-8 p-0">
        <summary className="cursor-pointer list-none px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
          What members see when they pay <span className="font-normal text-mute">· preview of the payment page</span>
        </summary>
        <div className="border-t border-line px-5 pt-5 pb-6">
          <p className="mb-5 max-w-2xl text-sm text-mute">
            This is the payment page members fill in, with the bank details and QR code from <code>config/pricing.ts</code>. You can switch Monthly
            and Yearly to see both amounts; the Submit button is turned off here.
          </p>
          <div className="max-w-xl">
            <JoinForm preview />
          </div>
        </div>
      </details>

      <section aria-labelledby="pending" className="mt-12">
        <div className="flex items-center gap-3">
          <h2 id="pending" className="text-xl">
            Awaiting review
          </h2>
          <span className="pay-count">{pending.length}</span>
        </div>

        {pending.length === 0 ? (
          <div className="pay-empty mt-4">
            <span aria-hidden className="pay-empty-mark">
              ✓
            </span>
            <p className="font-medium text-ink">Nothing waiting</p>
            <p className="text-sm text-mute">New payments appear here as members submit them.</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-4">
            {pending.map((p) => {
              const who = p.user.name ?? p.user.email;
              return (
                <li key={p.id} className="card pay-card">
                  <div className="pay-card-body">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <span aria-hidden className="pay-avatar">
                          {initials(who)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-lg font-semibold text-ink">{who}</p>
                          <p className="truncate text-sm text-mute">{p.user.field?.name ?? "No field yet"}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-semibold tracking-tight tabular-nums text-ink">{formatNPR(p.amount)}</p>
                        <p className="text-sm text-mute">Submitted {waitingFor(p.createdAt, now)}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="pay-tag pay-tag-gold">
                        {packages[p.subscription.package].name} · {cycleLabels[p.subscription.billingCycle].toLowerCase()}
                      </span>
                      <span className="pay-tag">{paymentMethods[p.method].name}</span>
                    </div>

                    <dl className="pay-details mt-4">
                      <div>
                        <dt>Reference</dt>
                        <dd>
                          <code className="pay-ref">{p.reference || "—"}</code>
                        </dd>
                      </div>
                      <div>
                        <dt>Email</dt>
                        <dd className="truncate">{p.user.email}</dd>
                      </div>
                      {p.user.contact && p.user.contact !== p.user.email && (
                        <div>
                          <dt>Contact</dt>
                          <dd className="truncate">{p.user.contact}</dd>
                        </div>
                      )}
                      <div>
                        <dt>Date</dt>
                        <dd>{formatDate(p.createdAt)}</dd>
                      </div>
                    </dl>

                    {p.screenshotType && (
                      <a
                        href={`/api/payments/${p.id}/screenshot`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ghost mt-4 inline-flex gap-2"
                      >
                        <svg aria-hidden viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6">
                          <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
                          <circle cx="7.5" cy="8" r="1.5" />
                          <path d="m3 15 4.5-4.5 3 3 2.5-2.5 4 4" />
                        </svg>
                        View receipt ({p.screenshotType.split("/")[1]})
                      </a>
                    )}
                  </div>

                  <div className="pay-card-action">
                    <p className="pay-eyebrow mb-3">Decision</p>
                    <ReviewPaymentForm paymentId={p.id} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="reviewed" className="mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="reviewed" className="text-xl">
            Recently reviewed
          </h2>
          <p className="text-sm text-mute">The last {reviewed.length} decisions</p>
        </div>
        {reviewed.length === 0 ? (
          <p className="mt-3 text-mute">No payments reviewed yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="table-admin w-full">
              <thead>
                <tr>
                  <th scope="col">Member</th>
                  <th scope="col">Package</th>
                  <th scope="col">Method</th>
                  <th scope="col" className="text-right">
                    Amount
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">Reviewed by</th>
                  <th scope="col">Membership</th>
                  <th scope="col">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {reviewed.map((p) => (
                  <tr key={p.id}>
                    <td className="font-medium text-ink">
                      <Link href={`/admin/members/${p.userId}`} className="link">
                        {p.user.name ?? p.user.email}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap">
                      {packages[p.subscription.package].name}
                      <span className="text-mute"> · {cycleLabels[p.subscription.billingCycle].toLowerCase()}</span>
                    </td>
                    <td>{paymentMethods[p.method].name}</td>
                    <td className="whitespace-nowrap text-right font-medium tabular-nums text-ink">{formatNPR(p.amount)}</td>
                    <td>
                      <span className={`pay-status ${p.status === "VERIFIED" ? "pay-status-ok" : "pay-status-no"}`}>
                        {p.status === "VERIFIED" ? "Verified" : "Rejected"}
                      </span>
                      {p.note && <p className="mt-1 max-w-56 text-xs italic text-mute">{p.note}</p>}
                    </td>
                    <td>
                      {p.verifiedBy?.name ?? p.verifiedBy?.email}
                      <p className="text-xs text-mute">{formatDate(p.verifiedAt)}</p>
                    </td>
                    <td className="whitespace-nowrap text-sm">
                      {p.status === "VERIFIED" && p.subscription.startsAt ? (
                        <>
                          {formatDate(p.subscription.startsAt)} – {formatDate(p.subscription.expiresAt)}
                        </>
                      ) : (
                        <span className="text-mute">—</span>
                      )}
                    </td>
                    <td>
                      {p.screenshotType ? (
                        <a href={`/api/payments/${p.id}/screenshot`} target="_blank" rel="noopener noreferrer" className="link whitespace-nowrap">
                          View receipt
                        </a>
                      ) : (
                        <span className="text-mute">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
