import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { offerStatus, OFFER_STATUS, type OfferStatus } from "@/lib/offer-status";
import { listFields } from "@/lib/queries";
import { DeleteOfferButton } from "../forms";

const views: { value: OfferStatus | ""; label: string }[] = [
  { value: "", label: "All offers" },
  { value: "live", label: "Live now" },
  { value: "scheduled", label: "Scheduled" },
  { value: "expired", label: "Expired" },
  { value: "hidden", label: "Hidden" },
];

export default async function AdminOffers({ searchParams }: PageProps<"/admin/offers">) {
  await requireAdmin();
  const sp = await searchParams;
  const show = views.some((v) => v.value && v.value === sp.show) ? (sp.show as OfferStatus) : "";
  const field = typeof sp.field === "string" ? sp.field.slice(0, 40) : "";
  const now = new Date();

  const [fields, all] = await Promise.all([
    listFields(),
    db.offer.findMany({
      orderBy: [{ field: { position: "asc" } }, { createdAt: "desc" }],
      include: { field: { select: { name: true } } },
    }),
  ]);
  const withStatus = all.map((o) => ({ ...o, status: offerStatus(o, now) }));
  const count = (s: OfferStatus) => withStatus.filter((o) => o.status === s).length;
  const offers = withStatus.filter((o) => (!show || o.status === show) && (!field || o.fieldId === field));
  const perField = new Map<string, number>();
  for (const o of withStatus) perField.set(o.fieldId, (perField.get(o.fieldId) ?? 0) + 1);

  const href = (next: { show?: string; field?: string }) => {
    const q = new URLSearchParams();
    const s = next.show ?? show;
    const f = next.field ?? field;
    if (s) q.set("show", s);
    if (f) q.set("field", f);
    const str = q.toString();
    return `/admin/offers${str ? `?${str}` : ""}`;
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">Member perks</p>
          <h1 className="mt-1">Offers</h1>
          <p className="mt-1 text-mute">Discounts members see in the app, grouped by field. Only live offers are shown to members.</p>
        </div>
        <Link href="/admin/offers/new" className="btn btn-sm inline-flex gap-2">
          <svg aria-hidden viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M10 4v12M4 10h12" />
          </svg>
          New offer
        </Link>
      </div>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(["live", "scheduled", "expired", "hidden"] as const).map((s) => (
          <li key={s}>
            <Link href={href({ show: show === s ? "" : s })} className={`card adm-tile ${show === s ? "adm-tile-on" : ""}`} aria-current={show === s ? "page" : undefined}>
              <span className="flex items-center justify-between gap-2">
                <span className="pay-eyebrow">{OFFER_STATUS[s].label}</span>
                <span aria-hidden className={`off-dot off-dot-${s}`} />
              </span>
              <span className="mt-2 block text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{count(s)}</span>
              <span className="mt-2 block text-sm text-mute">{OFFER_STATUS[s].note}</span>
            </Link>
          </li>
        ))}
      </ul>

      <nav aria-label="Filter by field" className="off-chips mt-6">
        <Link href={href({ field: "" })} className={`off-chip ${field ? "" : "off-chip-on"}`} aria-current={field ? undefined : "page"}>
          All fields <span className="off-chip-n">{withStatus.length}</span>
        </Link>
        {fields.map((f) => (
          <Link key={f.id} href={href({ field: f.id })} className={`off-chip ${field === f.id ? "off-chip-on" : ""}`} aria-current={field === f.id ? "page" : undefined}>
            {f.name} <span className="off-chip-n">{perField.get(f.id) ?? 0}</span>
          </Link>
        ))}
      </nav>

      <p className="mt-5 text-sm text-mute">
        {offers.length} offer{offers.length === 1 ? "" : "s"}
        {show && ` · ${views.find((v) => v.value === show)?.label.toLowerCase()}`}
        {(show || field) && (
          <>
            {" · "}
            <Link href="/admin/offers" className="link">
              Clear filters
            </Link>
          </>
        )}
      </p>

      {offers.length === 0 ? (
        <div className="pay-empty mt-4">
          <span aria-hidden className="pay-empty-mark">
            %
          </span>
          <p className="font-medium text-ink">{all.length ? "No offers match" : "No offers yet"}</p>
          <p className="text-sm text-mute">{all.length ? "Try another filter." : "Add the first discount for members."}</p>
          {!all.length && (
            <Link href="/admin/offers/new" className="btn btn-sm mt-3">
              New offer
            </Link>
          )}
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {offers.map((o) => (
            <li key={o.id} className={`card off-card ${o.status === "live" ? "" : "off-card-dim"}`}>
              <div className="off-card-top">
                <div className="flex items-center justify-between gap-2">
                  <span className="pay-tag">{o.field.name}</span>
                  <span className={`pay-status ${OFFER_STATUS[o.status].badge}`}>{OFFER_STATUS[o.status].label}</span>
                </div>
                <p className="off-discount mt-4">{o.discountText}</p>
                <Link href={`/admin/offers/${o.id}`} className="mt-2 block text-lg font-semibold text-ink hover:text-tika">
                  {o.name}
                </Link>
              </div>
              <div className="off-perf" aria-hidden />
              <dl className="off-meta">
                <div>
                  <dt>
                    <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <path d="M10 17.5s5.5-5 5.5-9.25a5.5 5.5 0 0 0-11 0C4.5 12.5 10 17.5 10 17.5Z" />
                      <circle cx="10" cy="8.25" r="1.9" />
                    </svg>
                    <span className="sr-only">Venue</span>
                  </dt>
                  <dd className="truncate">{o.venue}</dd>
                </div>
                <div>
                  <dt>
                    <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <rect x="3" y="4.5" width="14" height="12" rx="2" />
                      <path d="M3 8.5h14M7 3v3M13 3v3" />
                    </svg>
                    <span className="sr-only">Valid</span>
                  </dt>
                  <dd>
                    {o.validFrom || o.validUntil
                      ? `${o.validFrom ? formatDate(o.validFrom) : "Now"} – ${o.validUntil ? formatDate(o.validUntil) : "no end date"}`
                      : "No end date"}
                  </dd>
                </div>
              </dl>
              <div className="off-actions">
                <Link href={`/admin/offers/${o.id}`} className="adm-manage">
                  Edit
                </Link>
                <DeleteOfferButton id={o.id} title={o.name} className="sh-remove" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
