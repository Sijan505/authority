import "server-only";
import { cookies } from "next/headers";
import { type BrowseCity, type SectionConfig, LOCATION_CACHE_MAX_DAYS, LOCATION_REFRESH_AFTER_DAYS, sectionByDb } from "@/config/places";
import { db } from "@/lib/db";
import * as google from "@/lib/places/google-api";
import { type Filters, type FeaturedRow, buildList, categoryOf, nearbyRequest, originFor, parseLocationCookie, toPublicDetail } from "@/lib/places/logic";

// The only place that reads GOOGLE_PLACES_API_KEY. It is a server-only variable (no
// NEXT_PUBLIC_ prefix), so Next.js never puts it in browser code.
const key = () => process.env.GOOGLE_PLACES_API_KEY;

export const LOCATION_COOKIE = "authority_loc";

export const searchNearby = (section: SectionConfig, city: BrowseCity, category: string | null) => google.searchNearby(key(), nearbyRequest(section, city, category));
export const getPlaceSummary = (id: string) => google.getPlaceSummary(key(), id);

/** The viewer's position if their browser shared it, otherwise the city centre. */
export async function currentOrigin(city: BrowseCity) {
  const jar = await cookies();
  return originFor(city, parseLocationCookie(jar.get(LOCATION_COOKIE)?.value));
}

/** Place IDs hidden anywhere by an admin. */
export async function hiddenAmong(ids: string[]) {
  if (!ids.length) return new Set<string>();
  const rows = await db.place.findMany({ where: { googlePlaceId: { in: ids }, isHidden: true }, select: { googlePlaceId: true } });
  return new Set(rows.map((r) => r.googlePlaceId));
}

export async function isHidden(id: string) {
  return (await db.place.count({ where: { googlePlaceId: id, isHidden: true } })) > 0;
}

/** Featured picks of a section in a city, in admin order, with their live Google data. */
async function featuredWithPlaces(section: SectionConfig, city: BrowseCity, known: google.PlaceSummary[]) {
  const rows: FeaturedRow[] = await db.place.findMany({
    where: { section: section.db, city, isFeatured: true, isHidden: false },
    orderBy: [{ featuredRank: "asc" }, { createdAt: "asc" }],
    select: { googlePlaceId: true, featuredRank: true, authorityNote: true, lat: true, lng: true },
  });
  const byId = new Map(known.map((p) => [p.id, p]));
  const settled = await Promise.allSettled(rows.map(async (row) => byId.get(row.googlePlaceId) ?? (await getPlaceSummary(row.googlePlaceId))));
  return rows.flatMap((row, i) => {
    const r = settled[i];
    if (r.status === "rejected") {
      console.error(`[places] featured ${row.googlePlaceId}:`, r.reason instanceof Error ? r.reason.message : r.reason);
      return [];
    }
    return r.value ? [{ row, place: r.value }] : [];
  });
}

/** The public list for a section in a city. Throws google.PlacesError if Google can't be reached. */
export async function listSection(section: SectionConfig, city: BrowseCity, filters: Filters) {
  const [results, origin] = await Promise.all([searchNearby(section, city, filters.category), currentOrigin(city)]);
  const featured = await featuredWithPlaces(section, city, results);
  const hiddenIds = await hiddenAmong([...results.map((r) => r.id), ...featured.map((f) => f.place.id)]);
  return { origin, items: buildList({ section, results, featured, hiddenIds, filters, origin }) };
}

/** A place's detail page data, or null when hidden or unknown to Google. */
export async function placeDetail(id: string, section: SectionConfig, city: BrowseCity | null) {
  if (!google.isPlaceId(id) || (await isHidden(id))) return null;
  let place: google.PlaceDetail | null;
  try {
    place = await google.getPlaceDetail(key(), id);
  } catch (err) {
    if (err instanceof google.PlacesError && err.reason === "not-found") return null;
    throw err;
  }
  if (!place) return null;
  const picks = await db.place.findMany({
    where: { googlePlaceId: id, section: section.db, isFeatured: true, isHidden: false },
    select: { city: true, authorityNote: true },
  });
  const pick = picks.find((p) => p.city === city) ?? picks[0] ?? null;
  return toPublicDetail(place, pick);
}

/** Stores a place's ID, category and lat/lng (the only Google data the terms let us keep). */
export async function upsertPlaceRow(
  section: SectionConfig,
  city: BrowseCity,
  place: google.PlaceSummary,
  data: { isFeatured?: boolean; featuredRank?: number | null; isHidden?: boolean; authorityNote?: string | null } = {},
  client: Pick<typeof db, "place"> = db,
) {
  const location = place.location ? { lat: place.location.lat, lng: place.location.lng, cachedAt: new Date() } : {};
  const category = categoryOf(section, place)?.key ?? null;
  return client.place.upsert({
    where: { googlePlaceId_section_city: { googlePlaceId: place.id, section: section.db, city } },
    create: { googlePlaceId: place.id, section: section.db, city, category, ...location, ...data },
    update: { category, ...location, ...data },
  });
}

/**
 * Keeps stored Google data inside the terms: refreshes lat/lng (and the place ID, which
 * Google may change) once LOCATION_REFRESH_AFTER_DAYS old, and clears any lat/lng still
 * older than LOCATION_CACHE_MAX_DAYS. `force` refreshes the given rows regardless of age.
 */
export async function refreshPlaces(opts: { where?: { section?: SectionConfig["db"]; city?: string }; force?: boolean; limit?: number } = {}) {
  const now = Date.now();
  const day = 86_400_000;
  const staleBefore = new Date(now - LOCATION_REFRESH_AFTER_DAYS * day);
  const expiredBefore = new Date(now - LOCATION_CACHE_MAX_DAYS * day);

  const rows = await db.place.findMany({
    where: { ...opts.where, ...(opts.force ? {} : { OR: [{ cachedAt: null }, { cachedAt: { lt: staleBefore } }] }) },
    orderBy: { cachedAt: { sort: "asc", nulls: "first" } },
    take: opts.limit ?? 200,
  });

  let refreshed = 0;
  let failed = 0;
  let renamed = 0;
  for (const row of rows) {
    try {
      const fresh = await google.getPlaceLocation(key(), row.googlePlaceId);
      const data = { lat: fresh.location?.lat ?? null, lng: fresh.location?.lng ?? null, cachedAt: new Date() };
      if (fresh.id !== row.googlePlaceId) {
        // Google replaced the ID; keep the row but follow the new one (unless that row already exists).
        const clash = await db.place.findUnique({ where: { googlePlaceId_section_city: { googlePlaceId: fresh.id, section: row.section, city: row.city } } });
        await db.place.update({ where: { id: row.id }, data: clash ? data : { ...data, googlePlaceId: fresh.id } });
        renamed += clash ? 0 : 1;
      } else {
        await db.place.update({ where: { id: row.id }, data });
      }
      refreshed++;
    } catch (err) {
      failed++;
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[places] refresh ${row.googlePlaceId} (${sectionByDb(row.section)?.name} ${row.city}):`, msg);
      if (err instanceof google.PlacesError && err.reason === "no-key") break;
    }
  }

  // Whatever couldn't be refreshed in time must not be kept past the limit.
  const cleared = await db.place.updateMany({
    where: { cachedAt: { lt: expiredBefore } },
    data: { lat: null, lng: null, cachedAt: null },
  });

  return { checked: rows.length, refreshed, renamed, failed, cleared: cleared.count };
}
