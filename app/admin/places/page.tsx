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

  return (
    <>
      <h1 className="text-4xl font-medium text-brown">Places</h1>
      <p className="mt-2 max-w-3xl text-sm">
        Members only see Authority picks: the public Gaas, Baas and Kapas lists show the picks below, in this order, labelled &ldquo;Authority pick&rdquo;. Choose them from the
        places below (from OpenStreetMap, free, refreshed weekly), add any place by its OpenStreetMap link, or add a place OpenStreetMap doesn&apos;t have by hand. Remove takes a place
        off the list. Hidden places disappear everywhere. If a developer changes the Gaas or Kapas list in config/curated.ts, that city&apos;s picks are reset to the new list.
      </p>

      <form method="get" className="mt-6 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Section
          <select name="section" defaultValue={section.key} className="input mt-1 py-1 text-base">
            {placeSections.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          City
          <select name="city" defaultValue={city} className="input mt-1 py-1 text-base">
            {browseCities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-sm">
          Show
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <span>
          {total} places stored for {section.name}, {city} · last synced {fmt(lastSync._max.cachedAt)}
        </span>
        <PlaceButtons {...base} buttons={[{ op: "sync", label: "Sync now from OpenStreetMap", ghost: true }]} />
        <span className="text-mute">(takes up to a minute)</span>
      </div>

      <section className="mt-10">
        <h2 className="text-2xl font-medium text-brown">
          Authority picks: {section.name}, {city}
        </h2>
        {featured.length === 0 ? (
          <p className="mt-3 text-sm">No picks yet. Feature a place from the list below, add one by its OpenStreetMap link, or add one by hand.</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {featured.map((f, i) => (
              <li key={f.id} className="border border-gold/30 bg-paper p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {i + 1}. {f.name}
                      {f.isHidden && <span className="ml-2 text-sm text-error">(hidden)</span>}
                      {!isOsmId(f.osmId) && <span className="ml-2 text-sm text-mute">(added by hand)</span>}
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
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mt-10 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div>
          <h2 className="text-2xl font-medium text-brown">
            Places: {section.name}, {city}
          </h2>
          <form method="get" className="mt-3 flex gap-2">
            <input type="hidden" name="section" value={section.key} />
            <input type="hidden" name="city" value={city} />
            <label className="sr-only" htmlFor="q">
              Search by name
            </label>
            <input id="q" name="q" defaultValue={q} placeholder="Search by name" className="input mt-0 py-1 text-base" />
            <button type="submit" className="btn-ghost text-sm">
              Search
            </button>
          </form>
          {catalogue.length === 0 ? (
            <p className="mt-4 text-sm">{total === 0 ? "Loading places from OpenStreetMap in the background. Reload this page in a minute or two." : "No places match."}</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="table-admin">
                <thead>
                  <tr>
                    <th scope="col">Place</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {catalogue.map((p) => (
                    <tr key={p.id}>
                      <td>
                        {isOsmId(p.osmId) ? (
                          <a href={osmUrl(p.osmId)} target="_blank" rel="noopener noreferrer" className="link">
                            {p.name}
                          </a>
                        ) : (
                          p.name
                        )}
                        <span className="block text-sm text-mute">{p.typeLabel}</span>
                      </td>
                      <td>
                        <PlaceButtons
                          {...base}
                          placeId={p.osmId}
                          buttons={[
                            { op: "feature", label: "Feature" },
                            { op: "hide", label: "Hide", ghost: true },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {total > catalogue.length && <p className="mt-2 text-sm text-mute">Showing {catalogue.length} by name. Search to find others.</p>}
            </div>
          )}
          <OsmAttribution className="mt-3" />
        </div>
        <div>
          <h2 className="text-2xl font-medium text-brown">Add by OpenStreetMap link</h2>
          <p className="mt-1 text-sm">
            For a place that isn&apos;t listed: find it on{" "}
            <a href="https://www.openstreetmap.org" target="_blank" rel="noopener noreferrer" className="link">
              openstreetmap.org
            </a>
            , click it, and copy the page link (it looks like openstreetmap.org/node/123…).
          </p>
          <div className="mt-4">
            <AddPlaceForm {...base} />
          </div>
          <h2 className="mt-10 text-2xl font-medium text-brown">Add by hand</h2>
          <p className="mt-1 text-sm">For a place that isn&apos;t on OpenStreetMap. It shows the name and details you enter, with no map distance.</p>
          <div className="mt-4">
            <AddListedForm {...base} categories={section.categories.map((c) => ({ key: c.key, label: c.label }))} />
          </div>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-medium text-brown">Hidden places (all sections and cities)</h2>
        {hidden.length === 0 ? (
          <p className="mt-3 text-sm">Nothing is hidden.</p>
        ) : (
          <ul className="mt-4 divide-y divide-gold/20 border-y border-gold/30">
            {hidden.map((h) => {
              const s = sectionByDb(h.section)!;
              return (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    {h.name}{" "}
                    <span className="text-sm text-mute">
                      · hidden from{" "}
                      <Link href={`/admin/places?section=${s.key}&city=${h.city}`} className="link">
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
