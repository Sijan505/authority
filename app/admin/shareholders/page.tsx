import Link from "next/link";
import { formatPaisa, formatPercent } from "@/lib/allocate";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { monthLabel, monthOf, netSales, previewAllocations } from "@/lib/revenue";
import { DeleteShareholder, ROLE_LABEL, ShareholderForm } from "./forms";

export const metadata = { title: "Shareholders" };

// Segment colours, in the same order as the revenue page's split bar (.rev-seg-0 … 4).
const COLORS = ["#8a5a14", "#c8962a", "#e2c27a", "#6b3a10", "#b9a48a"];

function initials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** The owners and the technical partner, with their ownership shares. Admin only. */
export default async function ShareholdersPage() {
  await requireAdmin();
  const month = monthOf(new Date());
  const [holders, sales] = await Promise.all([db.shareholder.findMany({ orderBy: [{ basisPoints: "desc" }, { name: "asc" }] }), netSales(month)]);
  const total = holders.reduce((s, h) => s + h.basisPoints, 0);
  const ok = total === 10_000;
  const preview = ok ? await previewAllocations(sales.paisa) : null;
  const amountOf = new Map(preview?.map((a) => [a.shareholderId, a.amountPaisa]) ?? []);
  const owners = holders.filter((h) => h.role === "OWNER").length;
  const partners = holders.length - owners;

  // Ring chart: one conic-gradient stop per shareholder, pale gold for anything unassigned.
  const ends = holders.map((_, i) => holders.slice(0, i + 1).reduce((s, h) => s + h.basisPoints / 100, 0));
  const stops = holders.map((h, i) => `${COLORS[i % COLORS.length]} ${i ? ends[i - 1] : 0}% ${Math.min(ends[i], 100)}%`);
  const assigned = ends.at(-1) ?? 0;
  if (assigned < 100) stops.push(`rgb(200 150 42 / 0.14) ${assigned}% 100%`);
  const ring = `conic-gradient(${stops.join(", ") || "rgb(200 150 42 / 0.14) 0 100%"})`;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">Ownership</p>
          <h1 className="mt-1">Shareholders</h1>
          <p className="mt-1 max-w-[70ch] text-mute">
            The owners and the technical partner, each with a fixed share. Each month&apos;s net sales are split by these shares when you finalise it;
            changing a share only affects months you finalise afterwards.
          </p>
        </div>
        <Link href="/admin/revenue" className="btn-ghost inline-flex gap-2">
          <svg aria-hidden viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M3 16.5h14M5.5 13.5v-3M9 13.5v-7M12.5 13.5v-5M16 13.5V4.5" />
          </svg>
          Revenue share
        </Link>
      </div>

      <section aria-labelledby="total-h" className={`card sh-overview mt-6 ${ok ? "" : "sh-overview-bad"}`}>
        <div className="sh-ring" style={{ background: ring }} aria-hidden>
          <span className="sh-ring-hole">
            <span className="text-xl font-semibold tabular-nums text-ink">{formatPercent(total)}</span>
            <span className="text-[0.6875rem] text-mute">assigned</span>
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="total-h" className="text-lg">
              Total ownership
            </h2>
            {ok ? (
              <span className="pay-status pay-status-ok">Ready to finalise months</span>
            ) : (
              <span className="pay-status pay-status-no">
                {total < 10_000 ? `${formatPercent(10_000 - total)} unassigned` : `${formatPercent(total - 10_000)} over`}
              </span>
            )}
          </div>
          <p className={`mt-1 text-sm ${ok ? "text-mute" : "text-error"}`}>
            {ok ? "Shares add up to exactly 100%." : "Shares must add up to exactly 100% before a month can be finalised."}
          </p>
          {holders.length > 0 && (
            <ul className="sh-legend mt-4">
              {holders.map((h, i) => (
                <li key={h.id}>
                  <span aria-hidden className="rev-dot" style={{ background: COLORS[i % COLORS.length] }} />
                  <span className="truncate text-ink">{h.name}</span>
                  <span className="ml-auto tabular-nums font-medium text-ink">{formatPercent(h.basisPoints)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <dl className="sh-facts">
          <div>
            <dt>Owners</dt>
            <dd>{owners}</dd>
          </div>
          <div>
            <dt>Technical partners</dt>
            <dd>{partners}</dd>
          </div>
          <div>
            <dt>{monthLabel(month)} so far</dt>
            <dd>{formatPaisa(sales.paisa)}</dd>
          </div>
        </dl>
      </section>

      <div className="mt-10 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl">People</h2>
        <p className="text-sm text-mute">
          {holders.length} shareholder{holders.length === 1 ? "" : "s"}
        </p>
      </div>

      {holders.length === 0 ? (
        <div className="pay-empty mt-4">
          <span aria-hidden className="pay-empty-mark">
            +
          </span>
          <p className="font-medium text-ink">No shareholders yet</p>
          <p className="text-sm text-mute">Add the owners and the technical partner below.</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 lg:grid-cols-2">
          {holders.map((h, i) => {
            const amount = amountOf.get(h.id);
            return (
              <li key={h.id} className="card sh-card" style={{ ["--sh-color" as string]: COLORS[i % COLORS.length] }}>
                <div className="flex items-start gap-3">
                  <span aria-hidden className="sh-avatar">
                    {initials(h.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-semibold text-ink">{h.name}</p>
                    <span className={`pay-tag mt-1 ${h.role === "OWNER" ? "pay-tag-gold" : ""}`}>{ROLE_LABEL[h.role]}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-semibold leading-none tracking-tight tabular-nums text-ink">{formatPercent(h.basisPoints)}</p>
                    <p className="mt-1 text-xs text-mute">ownership</p>
                  </div>
                </div>

                <div className="dash-track mt-4">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, h.basisPoints / 100)}%`, background: "var(--sh-color)" }} />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                  <p className="text-sm text-mute">
                    {monthLabel(month)} so far:{" "}
                    <b className="font-semibold tabular-nums text-ink">{amount !== undefined ? formatPaisa(amount) : "—"}</b>
                  </p>
                  <div className="flex items-center gap-2">
                    <details className="sh-edit">
                      <summary className="adm-manage">Edit</summary>
                      <div className="sh-edit-panel">
                        <ShareholderForm holder={{ id: h.id, name: h.name, role: h.role, percent: (h.basisPoints / 100).toFixed(2) }} />
                      </div>
                    </details>
                    <DeleteShareholder id={h.id} name={h.name} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-labelledby="add-h" className="card sh-add mt-8">
        <div className="dash-head">
          <div>
            <h2 id="add-h">Add a shareholder</h2>
            <p className="text-sm text-mute">
              {ok ? "Shares already add up to 100%: lower someone else's share first." : `${formatPercent(Math.max(0, 10_000 - total))} is still unassigned.`}
            </p>
          </div>
        </div>
        <div className="mt-4">
          <ShareholderForm />
        </div>
      </section>
    </>
  );
}
