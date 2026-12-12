import Link from "next/link";
import { OsmAttribution } from "@/components/places";
import { browseCities, isBrowseCity, placeSections, sectionByDb, sectionByKey } from "@/config/places";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { isOsmId, osmUrl } from "@/lib/places/osm";
import { refreshCatalogueIfStale } from "@/lib/places/service";
import { AddListedForm, AddPlaceForm, NoteForm, PlaceButtons } from "./forms";

export const metadata = { title: "Places" };
// "Sync now" waits for OpenStreetMap, which can take a minute or more.
export const maxDuration = 300;

const fmt = (d: Date | null) => (d ? d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kathmandu" }) : "never");

/** Authority picks, hidden places and OpenStreetMap sync, per section and city. */
export default async function AdminPlaces({ searchParams }: PageProps<"/admin/places">) {
  await requireAdmin();
  const sp = await searchParams;
  const section = sectionByKey(typeof sp.section === "string" ? sp.section : "") ?? placeSections[0];
  const city = isBrowseCity(sp.city) ? sp.city : browseCities[0];
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const base = { section: section.key, city };
  const where = { section: section.db, city };

  // The full list of places to choose picks from syncs in the background when empty or a week old.
  await refreshCatalogueIfStale(section, city);
  const [featured, catalogue, total, hidden, lastSync] = await Promise.all([
    db.place.findMany({ where: { ...where, isFeatured: true }, orderBy: [{ featuredRank: "asc" }, { createdAt: "asc" }] }),
    db.place.findMany({
      where: { ...where, isFeatured: false, isHidden: false, ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}) },
      orderBy: { name: "asc" },
      take: 60,
    }),
    db.place.count({ where }),
    db.place.findMany({ where: { isHidden: true }, distinct: ["osmId"], orderBy: { updatedAt: "desc" }, take: 50 }),
    db.place.aggregate({ where: { ...where, isFeatured: false }, _max: { cachedAt: true } }),
  ]);

  const pickCount = featured.filter((f) => !f.isHidden).length;
  const href = (next: { section?: string; city?: string }) => `/admin/places?section=${next.section ?? section.key}&city=${encodeURIComponent(next.city ?? city)}`;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">Gaas, Baas and Kapas</p>
          <h1 className="mt-1">Places</h1>
          <p className="mt-1 max-w-3xl text-mute">Members only see Authority picks, in the order set here, labelled &ldquo;Authority pick&rdquo;.</p>
        </div>
        <details className="adm-disclosure">
          <summary className="btn-ghost inline-flex gap-2">
            <svg aria-hidden viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7">
              <circle cx="10" cy="10" r="7" />
              <path d="M10 9v4.5M10 6.5v.01" />
            </svg>
            How picks work
          </summary>
          <div className="adm-disclosure-panel card text-sm">
            <p>
              Choose picks from the places list (from OpenStreetMap, free, refreshed weekly), add any place by its OpenStreetMap link, or add a place
              OpenStreetMap doesn&apos;t have by hand.
            </p>
            <p className="mt-2">Remove takes a place off the picks. Hidden places disappear everywhere, in every section and city.</p>
            <p className="mt-2 text-mute">
              If a developer changes the Gaas or Kapas list in config/curated.ts, that city&apos;s picks are reset to the new list.
            </p>
          </div>
        </details>
      </div>

      <nav aria-label="Section" className="pl-tabs mt-6">
        {placeSections.map((s) => (
          <Link key={s.key} href={href({ section: s.key })} className={`pl-tab ${s.key === section.key ? "pl-tab-on" : ""}`} aria-current={s.key === section.key ? "page" : undefined}>
            <span className="pay-eyebrow">{s.kicker}</span>
            <span className="block text-lg font-semibold text-ink">{s.name}</span>
          </Link>
        ))}
      </nav>

      <nav aria-label="City" className="off-chips mt-4">
        {browseCities.map((c) => (
          <Link key={c} href={href({ city: c })} className={`off-chip ${c === city ? "off-chip-on" : ""}`} aria-current={c === city ? "page" : undefined}>
            {c}
          </Link>
        ))}
      </nav>

      <section className="pl-status mt-6">
        <dl className="pl-status-facts">
          <div>
            <dt>Authority picks</dt>
            <dd>{pickCount}</dd>
          </div>
          <div>
            <dt>Places stored</dt>
            <dd>{total}</dd>
          </div>
          <div>
            <dt>Hidden (everywhere)</dt>
            <dd>{hidden.length === 50 ? "50+" : hidden.length}</dd>
          </div>
          <div>
            <dt>Last synced</dt>
            <dd className="text-base">{fmt(lastSync._max.cachedAt)}</dd>
          </div>
        </dl>
        <div className="pl-status-sync">
          <PlaceButtons {...base} buttons={[{ op: "sync", label: "Sync from OpenStreetMap", ghost: true }]} />
          <span className="text-xs text-mute">Takes up to a minute</span>
        </div>
      </section>

      <section aria-labelledby="picks" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="picks" className="text-xl">
            Authority picks
          </h2>
          <p className="text-sm text-mute">
            {section.name}, {city} · shown to members in this order
          </p>
        </div>
        {featured.length === 0 ? (
          <div className="pay-empty mt-4">
            <span aria-hidden className="pay-empty-mark">
              ★
            </span>
            <p className="font-medium text-ink">No picks yet</p>
            <p className="text-sm text-mute">Feature a place from the list below, or add one by its OpenStreetMap link or by hand.</p>
          </div>
        ) : (
          <ol className="mt-4 space-y-3">
            {featured.map((f, i) => (
              <li key={f.id} className={`card pl-pick ${f.isHidden ? "off-card-dim" : ""}`}>
                <span aria-hidden className="pl-rank">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                        <span className="sr-only">{i + 1}. </span>
                        {isOsmId(f.osmId) ? (
                          <a href={osmUrl(f.osmId)} target="_blank" rel="noopener noreferrer" className="hover:text-tika">
                            {f.name}
                          </a>
                        ) : (
                          f.name
                        )}
                        {f.isHidden && <span className="pay-status pay-status-no">Hidden</span>}
                        {!isOsmId(f.osmId) && <span className="pay-status adm-badge-mute">Added by hand</span>}
                      </p>
                      <p className="text-sm text-mute">{f.typeLabel ?? "—"}</p>
                    </div>
                    <PlaceButtons
                      {...base}
                      placeId={f.osmId}
                      buttons={[
                        ...(i > 0 ? [{ op: "up", label: "↑ Up", ghost: true }] : []),
                        ...(i < featured.length - 1 ? [{ op: "down", label: "↓ Down", ghost: true }] : []),
                        { op: "unfeature", label: "Remove", ghost: true },
                      ]}
                    />
                  </div>
                  <div className="mt-3">
                    <NoteForm {...base} placeId={f.osmId} note={f.authorityNote} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="card">
          <div className="dash-head">
            <div>
              <h2>Places to choose from</h2>
              <p className="text-sm text-mute">
                {section.name}, {city} · from OpenStreetMap
              </p>
            </div>
          </div>
          <form method="get" role="search" className="mt-4">
            <input type="hidden" name="section" value={section.key} />
            <input type="hidden" name="city" value={city} />
            <label className="adm-search">
              <span className="sr-only">Search by name</span>
              <svg aria-hidden viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="9" cy="9" r="5.5" />
                <path d="m13.5 13.5 3 3" />
              </svg>
              <input id="q" name="q" type="search" defaultValue={q} placeholder="Search by name" />
            </label>
          </form>
          {catalogue.length === 0 ? (
            <p className="mt-4 text-sm text-mute">
              {total === 0 ? "Loading places from OpenStreetMap in the background. Reload this page in a minute or two." : "No places match."}
            </p>
          ) : (
            <ul className="pl-list mt-3">
              {catalogue.map((p) => (
                <li key={p.id}>
                  <span className="min-w-0">
                    {isOsmId(p.osmId) ? (
                      <a href={osmUrl(p.osmId)} target="_blank" rel="noopener noreferrer" className="block truncate font-medium text-ink hover:text-tika">
                        {p.name}
                      </a>
                    ) : (
                      <span className="block truncate font-medium text-ink">{p.name}</span>
                    )}
                    <span className="block truncate text-xs text-mute">{p.typeLabel}</span>
                  </span>
                  <PlaceButtons
                    {...base}
                    placeId={p.osmId}
                    buttons={[
                      { op: "feature", label: "Feature" },
                      { op: "hide", label: "Hide", ghost: true },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
          {total > catalogue.length && catalogue.length > 0 && <p className="mt-3 text-xs text-mute">Showing {catalogue.length} by name. Search to find others.</p>}
          <OsmAttribution className="mt-4" />
        </div>

        <div className="space-y-6">
          <div className="card">
            <div className="dash-head">
              <div>
                <h2>Add by OpenStreetMap link</h2>
                <p className="text-sm text-mute">
                  Find the place on{" "}
                  <a href="https://www.openstreetmap.org" target="_blank" rel="noopener noreferrer" className="link">
                    openstreetmap.org
                  </a>
                  , click it and copy the page link.
                </p>
              </div>
            </div>
            <div className="mt-4">
              <AddPlaceForm {...base} />
            </div>
          </div>
          <details className="card pl-hand">
            <summary>
              <span>
                <span className="block font-semibold text-ink">Add by hand</span>
                <span className="block text-sm font-normal text-mute">For a place that isn&apos;t on OpenStreetMap.</span>
              </span>
              <span aria-hidden className="pl-hand-plus">
                +
              </span>
            </summary>
            <div className="mt-4 border-t border-line pt-4">
              <AddListedForm {...base} categories={section.categories.map((c) => ({ key: c.key, label: c.label }))} />
            </div>
          </details>
        </div>
      </section>

      <section aria-labelledby="hidden" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="hidden" className="text-xl">
            Hidden places
          </h2>
          <p className="text-sm text-mute">All sections and cities</p>
        </div>
        {hidden.length === 0 ? (
          <p className="mt-3 text-sm text-mute">Nothing is hidden.</p>
        ) : (
          <ul className="pl-list card mt-4">
            {hidden.map((h) => {
              const s = sectionByDb(h.section)!;
              return (
                <li key={h.id}>
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-ink">{h.name}</span>
                    <span className="block text-xs text-mute">
                      Hidden from{" "}
                      <Link href={`/admin/places?section=${s.key}&city=${encodeURIComponent(h.city)}`} className="link">
                        {s.name}, {h.city}
                      </Link>{" "}
                      and everywhere else
                    </span>
                  </span>
                  <PlaceButtons section={s.key} city={h.city} placeId={h.osmId} buttons={[{ op: "unhide", label: "Unhide", ghost: true }]} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
