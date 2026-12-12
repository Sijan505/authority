import Link from "next/link";
import { formatPaisa, formatPercent } from "@/lib/allocate";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { listMonths, monthEnded, monthLabel, netSales, previewAllocations, type Allocation } from "@/lib/revenue";
import { PeriodAction, ROLE_LABEL } from "../shareholders/forms";

export const metadata = { title: "Revenue share" };

/**
 * Monthly revenue share. Net sales = membership payments verified in the month
 * (Nepal time). Open months show a live split by today's shares; finalised months
 * show the amounts saved when they were finalised. Admin only.
 */
export default async function RevenuePage() {
  await requireAdmin();
  const [months, periods, holderCount] = await Promise.all([
    listMonths(),
    db.revenuePeriod.findMany({ include: { allocations: { orderBy: [{ basisPoints: "desc" }, { name: "asc" }] } } }),
    db.shareholder.count(),
  ]);
  const byMonth = new Map(periods.map((p) => [p.month, p]));

  const rows = await Promise.all(
    months.map(async (month) => {
      const p = byMonth.get(month);
      if (p?.status === "FINALIZED") {
        const allocations: Allocation[] = p.allocations.map((a) => ({ shareholderId: a.shareholderId, name: a.name, role: a.role, basisPoints: a.basisPoints, amountPaisa: a.amountPaisa }));
        return { month, finalized: true, net: p.netSalesPaisa, count: p.paymentCount, allocations, finalizedAt: p.finalizedAt };
      }
      const sales = await netSales(month);
      return { month, finalized: false, net: sales.paisa, count: sales.count, allocations: await previewAllocations(sales.paisa), finalizedAt: null };
    }),
  );
  const finalizedTotal = rows.filter((r) => r.finalized).reduce((s, r) => s + r.net, BigInt(0));
  const openTotal = rows.filter((r) => !r.finalized).reduce((s, r) => s + r.net, BigInt(0));
  const current = rows[0];
  const previous = rows[1];
  const change = current && previous && previous.net > BigInt(0) ? Number(((current.net - previous.net) * BigInt(1000)) / previous.net) / 10 : null;
  const openCount = rows.filter((r) => !r.finalized && r.net > BigInt(0)).length;

  // The last 12 months, oldest first, for the bar chart.
  const chart = rows.slice(0, 12).reverse();
  const chartMax = chart.reduce((m, r) => (r.net > m ? r.net : m), BigInt(1));
  const shortMonth = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short" });

  const tiles = [
    {
      label: current ? `${monthLabel(current.month)} so far` : "This month",
      value: formatPaisa(current?.net ?? BigInt(0)),
      note: change === null ? `${current?.count ?? 0} verified payments` : null,
      change,
    },
    { label: "Finalised · all months", value: formatPaisa(finalizedTotal), note: `${rows.filter((r) => r.finalized).length} months finalised` },
    { label: "Not finalised yet", value: formatPaisa(openTotal), note: openCount ? `${openCount} month${openCount === 1 ? "" : "s"} with sales to finalise` : "Nothing to finalise" },
    { label: "Shareholders", value: String(holderCount), note: holderCount ? "Splitting each month" : "Add them first" },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">Monthly split of net sales</p>
          <h1 className="mt-1">Revenue share</h1>
          <p className="mt-1 max-w-[70ch] text-mute">
            Net sales for a month is the total of membership payments verified in it (Nepal time), split by ownership to the paisa. Finalising saves
            the split; reopening lets you correct it.
          </p>
        </div>
        <Link href="/admin/shareholders" className="btn-ghost inline-flex gap-2">
          <svg aria-hidden viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="7.5" cy="7" r="2.8" />
            <path d="M2.5 16c.6-2.8 2.6-4.3 5-4.3s4.4 1.5 5 4.3" />
            <circle cx="14" cy="7.5" r="2.2" />
            <path d="M13.5 11.7c2 .1 3.5 1.4 4 3.8" />
          </svg>
          Shareholders
        </Link>
      </div>

      {holderCount === 0 && (
        <div className="rev-alert mt-6">
          <strong>No shareholders yet.</strong>{" "}
          <Link href="/admin/shareholders" className="link">
            Add the owners and the technical partner
          </Link>{" "}
          before finalising any month.
        </div>
      )}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label} className="card dash-kpi">
            <p className="pay-eyebrow">{t.label}</p>
            <p className="mt-3 text-[1.625rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{t.value}</p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-mute">
              {t.change != null && (
                <>
                  <span className={`dash-trend ${t.change > 0 ? "dash-trend-up" : t.change < 0 ? "dash-trend-down" : ""}`}>
                    {t.change > 0 ? "▲" : t.change < 0 ? "▼" : "•"} {Math.abs(t.change)}%
                  </span>
                  vs last month
                </>
              )}
              {t.note}
            </p>
          </li>
        ))}
      </ul>

      {chart.length > 1 && (
        <section aria-labelledby="trend" className="card mt-6">
          <div className="dash-head">
            <div>
              <h2 id="trend">Net sales by month</h2>
              <p className="text-sm text-mute">Last {chart.length} months · gold is finalised, light is still open</p>
            </div>
          </div>
          <ol className="rev-chart mt-5" aria-label="Net sales by month">
            {chart.map((r) => {
              const h = r.net > BigInt(0) ? Math.max(3, Number((r.net * BigInt(1000)) / chartMax) / 10) : 0;
              return (
                <li key={r.month} title={`${monthLabel(r.month)}: ${formatPaisa(r.net)}${r.finalized ? " · finalised" : " · open"}`}>
                  <span className="rev-bar-wrap">
                    <span className={`rev-bar ${r.finalized ? "rev-bar-final" : ""}`} style={{ height: `${h}%` }} />
                  </span>
                  <span className="rev-bar-label">{shortMonth(r.month)}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <h2 className="mt-10 text-xl">Months</h2>
      <ul className="mt-4 space-y-5">
        {rows.map((r) => {
          const label = monthLabel(r.month);
          const sum = r.allocations?.reduce((s, a) => s + a.amountPaisa, BigInt(0)) ?? BigInt(0);
          const balanced = sum === r.net;
          return (
            <li key={r.month} className={`card rev-month ${r.finalized ? "rev-month-final" : ""}`}>
              <div className="rev-month-head">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg">{label}</h3>
                    {r.finalized ? (
                      <span className="pay-status pay-status-ok">Finalised</span>
                    ) : monthEnded(r.month) ? (
                      <span className="pay-status adm-badge-gold">Ready to finalise</span>
                    ) : (
                      <span className="pay-status adm-badge-mute">In progress</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-mute">
                    {r.finalized
                      ? r.finalizedAt &&
                        `Finalised ${r.finalizedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" })}`
                      : monthEnded(r.month)
                        ? "Live figures · the month is over"
                        : "Live figures · payments verified later this month will be added"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="pay-eyebrow">Net sales</p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-ink">{formatPaisa(r.net)}</p>
                  <p className="text-xs text-mute">
                    {r.count} verified payment{r.count === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              {r.allocations ? (
                <>
                  {r.allocations.length > 0 && (
                    <div className="rev-split mt-5" aria-hidden>
                      {r.allocations.map((a, i) => (
                        <span key={a.shareholderId ?? `${a.name}-${i}`} className={`rev-seg rev-seg-${i % 5}`} style={{ width: `${a.basisPoints / 100}%` }} />
                      ))}
                    </div>
                  )}
                  <div className="mt-4 overflow-x-auto">
                    <table className="table-admin w-full">
                      <thead>
                        <tr>
                          <th scope="col">Shareholder</th>
                          <th scope="col">Role</th>
                          <th scope="col" className="text-right">
                            Share
                          </th>
                          <th scope="col" className="text-right">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.allocations.map((a, i) => (
                          <tr key={a.shareholderId ?? `${a.name}-${i}`}>
                            <td>
                              <span className="flex items-center gap-2 font-medium text-ink">
                                <span aria-hidden className={`rev-dot rev-seg-${i % 5}`} />
                                {a.name}
                              </span>
                            </td>
                            <td>
                              <span className={`pay-tag ${a.role === "OWNER" ? "pay-tag-gold" : ""}`}>{ROLE_LABEL[a.role]}</span>
                            </td>
                            <td className="text-right tabular-nums">{formatPercent(a.basisPoints)}</td>
                            <td className="text-right font-medium tabular-nums text-ink">{formatPaisa(a.amountPaisa)}</td>
                          </tr>
                        ))}
                        <tr className="rev-total">
                          <td colSpan={2}>Total</td>
                          <td className="text-right tabular-nums">{formatPercent(r.allocations.reduce((s, a) => s + a.basisPoints, 0))}</td>
                          <td className="text-right tabular-nums">{formatPaisa(sum)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="rev-alert mt-5">
                  Ownership doesn&apos;t add up to 100%, so there is no split yet.{" "}
                  <Link href="/admin/shareholders" className="link">
                    Fix the shareholders
                  </Link>
                  .
                </div>
              )}

              <div className="rev-month-foot">
                <span className="text-sm">
                  {r.allocations &&
                    (balanced ? (
                      <span className="pay-status pay-status-ok">Adds up to net sales</span>
                    ) : (
                      <span className="pay-status pay-status-no">Doesn&apos;t add up to net sales</span>
                    ))}
                </span>
                {r.finalized ? (
                  <PeriodAction month={r.month} label={label} mode="reopen" />
                ) : (
                  r.allocations && <PeriodAction month={r.month} label={label} mode="finalize" />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
