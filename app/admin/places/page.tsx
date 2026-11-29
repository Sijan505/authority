import Link from "next/link";
import { GoogleAttribution } from "@/components/places";
import { browseCities, isBrowseCity, placeSections, sectionByDb, sectionByKey } from "@/config/places";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { type PlaceSummary, PlacesError } from "@/lib/places/google-api";
import { mapsLink } from "@/lib/places/logic";
import { getPlaceSummary, searchNearby } from "@/lib/places/service";
import { AddPlaceForm, NoteForm, PlaceButtons } from "./forms";

export const metadata = { title: "Places" };

/** Live Google names for stored place IDs; a failed lookup shows the ID instead. */
async function namesFor(ids: string[]) {
  const settled = await Promise.allSettled(ids.map((id) => getPlaceSummary(id)));
  return new Map(ids.map((id, i) => [id, settled[i].status === "fulfilled" ? (settled[i].value as PlaceSummary | null) : null]));
}

const fmt = (d: Date | null) => (d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kathmandu" }) : "never");

/** Authority picks and hidden places per section and city. */
export default async function AdminPlaces({ searchParams }: PageProps<"/admin/places">) {
  await requireAdmin();
  const sp = await searchParams;
  const section = sectionByKey(typeof sp.section === "string" ? sp.section : "") ?? placeSections[0];
  const city = isBrowseCity(sp.city) ? sp.city : browseCities[0];
  const base = { section: section.key, city };

  const [featured, hidden] = await Promise.all([
    db.place.findMany({ where: { section: section.db, city, isFeatured: true }, orderBy: [{ featuredRank: "asc" }, { createdAt: "asc" }] }),
    db.place.findMany({ where: { isHidden: true }, distinct: ["googlePlaceId"], orderBy: { updatedAt: "desc" }, take: 50 }),
  ]);

  let results: PlaceSummary[] = [];
  let googleError: string | null = null;
  try {
    results = await searchNearby(section, city, null);
  } catch (err) {
    googleError =
      err instanceof PlacesError && err.reason === "no-key"
        ? "GOOGLE_PLACES_API_KEY isn't set, so Google can't be reached. See README → Places."
        : `Google Places isn't responding (${err instanceof Error ? err.message : "unknown error"}).`;
  }
  const inResults = new Map(results.map((r) => [r.id, r]));
  const lookups = await namesFor([...new Set([...featured, ...hidden].map((p) => p.googlePlaceId).filter((id) => !inResults.has(id)))]);
  const place = (id: string) => inResults.get(id) ?? lookups.get(id) ?? null;
  const featuredIds = new Set(featured.map((f) => f.googlePlaceId));
  const hiddenIds = new Set(hidden.map((h) => h.googlePlaceId));

  return (
    <>
      <h1 className="text-4xl font-medium text-brown">Places</h1>
      <p className="mt-2 max-w-3xl text-sm">
        Authority picks show at the top of a section&apos;s list in one city, in this order, with the &ldquo;Authority pick&rdquo; label. Hidden places disappear from every public list and
        detail page. Ratings, names and reviews come live from Google; only the place ID and its lat/lng (refreshed within 30 days) are stored.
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
        <span className="ml-auto">
          <PlaceButtons {...base} buttons={[{ op: "refresh", label: "Refresh Google data now", ghost: true }]} />
        </span>
      </form>

      {googleError && <p className="mt-6 border border-error/40 bg-paper p-4 text-error">{googleError}</p>}

      <section className="mt-10">
        <h2 className="text-2xl font-medium text-brown">
          Authority picks: {section.name}, {city}
        </h2>
        {featured.length === 0 ? (
          <p className="mt-3 text-sm">No picks yet. Feature a place from the Google list below or by its place ID.</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {featured.map((f, i) => {
              const p = place(f.googlePlaceId);
              return (
                <li key={f.id} className="border border-gold/30 bg-paper p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">
                        {i + 1}. {p?.name ?? <code className="text-sm">{f.googlePlaceId}</code>}
                        {f.isHidden && <span className="ml-2 text-sm text-error">(hidden)</span>}
                      </p>
                      <p className="text-sm text-mute">
                        {p?.rating != null ? `${p.rating.toFixed(1)} ★ · ${p.reviewCount} reviews` : "No rating"} · location cached {fmt(f.cachedAt)}
                      </p>
                    </div>
                    <PlaceButtons
                      {...base}
                      placeId={f.googlePlaceId}
                      buttons={[
                        ...(i > 0 ? [{ op: "up", label: "↑ Up", ghost: true }] : []),
                        ...(i < featured.length - 1 ? [{ op: "down", label: "↓ Down", ghost: true }] : []),
                        { op: "unfeature", label: "Remove", ghost: true },
                      ]}
                    />
                  </div>
                  <div className="mt-3">
                    <NoteForm {...base} placeId={f.googlePlaceId} note={f.authorityNote} />
                  </div>
                  {p && <GoogleAttribution mapsUri={mapsLink(p.id, p.mapsUri)} className="mt-2" />}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="mt-10 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div>
          <h2 className="text-2xl font-medium text-brown">From Google: {section.name}, {city}</h2>
          <p className="mt-1 text-sm">The 20 most popular matches near the city centre, as Google returns them right now.</p>
          {results.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="table-admin">
                <thead>
                  <tr>
                    <th scope="col">Place</th>
                    <th scope="col">Rating</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <a href={mapsLink(r.id, r.mapsUri)} target="_blank" rel="noopener noreferrer" className="link">
                          {r.name}
                        </a>
                        <span className="block text-sm text-mute">{r.typeLabel}</span>
                      </td>
                      <td className="whitespace-nowrap">{r.rating != null ? `${r.rating.toFixed(1)} (${r.reviewCount})` : "—"}</td>
                      <td>
                        {hiddenIds.has(r.id) ? (
                          <PlaceButtons {...base} placeId={r.id} buttons={[{ op: "unhide", label: "Unhide", ghost: true }]} />
                        ) : (
                          <PlaceButtons
                            {...base}
                            placeId={r.id}
                            buttons={[...(featuredIds.has(r.id) ? [] : [{ op: "feature", label: "Feature" }]), { op: "hide", label: "Hide", ghost: true }]}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <GoogleAttribution className="mt-3" />
            </div>
          )}
        </div>
        <div>
          <h2 className="text-2xl font-medium text-brown">Add by place ID</h2>
          <p className="mt-1 text-sm">
            For a place that isn&apos;t in Google&apos;s top 20. Find its ID with Google&apos;s{" "}
            <a href="https://developers.google.com/maps/documentation/places/web-service/place-id" target="_blank" rel="noopener noreferrer" className="link">
              Place ID finder
            </a>
            .
          </p>
          <div className="mt-4">
            <AddPlaceForm {...base} />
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
              const p = place(h.googlePlaceId);
              const s = sectionByDb(h.section)!;
              return (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    {p?.name ?? <code className="text-sm">{h.googlePlaceId}</code>}{" "}
                    <span className="text-sm text-mute">
                      · hidden from{" "}
                      <Link href={`/admin/places?section=${s.key}&city=${h.city}`} className="link">
                        {s.name}, {h.city}
                      </Link>{" "}
                      and everywhere else
                    </span>
                  </span>
                  <PlaceButtons section={s.key} city={h.city} placeId={h.googlePlaceId} buttons={[{ op: "unhide", label: "Unhide", ghost: true }]} />
                </li>
              );
            })}
          </ul>
        )}
        {hidden.some((h) => place(h.googlePlaceId)) && <GoogleAttribution className="mt-3" />}
      </section>
    </>
  );
}
