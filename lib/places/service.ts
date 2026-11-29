import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { type BrowseCity, type SectionConfig, SYNC_STALE_DAYS, sectionByDb } from "@/config/places";
import { db } from "@/lib/db";
import { type Filters, buildList, originFor, parseLocationCookie, toPublicDetail } from "@/lib/places/logic";
import { osmUrl } from "@/lib/places/osm";
import { syncSection } from "@/lib/places/sync";

export const LOCATION_COOKIE = "authority_loc";

const STALE_MS = SYNC_STALE_DAYS * 86_400_000;
const RETRY_MS = 5 * 60_000;
/** Per-server-instance guard so a slow or failing sync isn't started on every page view. */
const attempts = new Map<string, number>();

/** The viewer's position if their browser shared it, otherwise the city centre. */
export async function currentOrigin(city: BrowseCity) {
  const jar = await cookies();
  return originFor(city, parseLocationCookie(jar.get(LOCATION_COOKIE)?.value));
}

/** Place IDs hidden anywhere by an admin. */
export async function hiddenAmong(ids: string[]) {
  if (!ids.length) return new Set<string>();
  const rows = await db.place.findMany({ where: { osmId: { in: ids }, isHidden: true }, select: { osmId: true }, distinct: ["osmId"] });
  return new Set(rows.map((r) => r.osmId));
}

/** Syncs a section and city from OpenStreetMap now (admin, seed-like) and logs the outcome. */
export async function runSync(section: SectionConfig, city: BrowseCity, budgetMs = 200_000) {
  attempts.set(`${section.db}:${city}`, Date.now());
  const t0 = Date.now();
  console.log(`[places] sync ${section.name} ${city} started`);
  // The budget leaves time to write rows before Vercel's 300-second function limit.
  const stored = await syncSection(db, section, city, { budgetMs });
  console.log(`[places] synced ${section.name} ${city}: ${stored} places in ${Math.round((Date.now() - t0) / 1000)}s`);
  return stored;
}

/** Starts a background sync after the response is sent, unless one was tried recently. */
function syncLater(section: SectionConfig, city: BrowseCity) {
  const key = `${section.db}:${city}`;
  if (Date.now() - (attempts.get(key) ?? 0) < RETRY_MS) return;
  attempts.set(key, Date.now());
  after(async () => {
    try {
      await runSync(section, city);
    } catch (err) {
      console.error(`[places] sync ${section.name} ${city} failed:`, err instanceof Error ? err.message : err);
    }
  });
}

/**
 * The public list for a section in a city, read from the database. An empty or week-old
 * section and city is synced from OpenStreetMap in the background; `syncing` is true while
 * there is nothing to show yet.
 */
export async function listSection(section: SectionConfig, city: BrowseCity, filters: Filters) {
  const [places, origin, newest] = await Promise.all([
    db.place.findMany({ where: { section: section.db, city, isHidden: false } }),
    currentOrigin(city),
    db.place.aggregate({ where: { section: section.db, city, isFeatured: false }, _max: { cachedAt: true } }),
  ]);
  const lastSync = newest._max.cachedAt?.getTime() ?? 0;
  const syncing = lastSync === 0;
  if (syncing || Date.now() - lastSync > STALE_MS) syncLater(section, city);

  const hiddenIds = await hiddenAmong(places.map((p) => p.osmId));
  return { origin, syncing, items: buildList({ places, hiddenIds, filters, origin }) };
}

/** A place's detail page data, or null when hidden or not listed in this section. */
export async function placeDetail(osmId: string, section: SectionConfig, city: BrowseCity | null) {
  const rows = await db.place.findMany({ where: { osmId } });
  if (rows.some((r) => r.isHidden)) return null;
  const inSection = rows.filter((r) => r.section === section.db);
  const row = inSection.find((r) => r.city === city && r.isFeatured) ?? inSection.find((r) => r.city === city) ?? inSection.find((r) => r.isFeatured) ?? inSection[0];
  return row ? toPublicDetail(row, osmUrl(osmId)) : null;
}

export const sectionLabel = (dbSection: string) => sectionByDb(dbSection)?.name ?? dbSection;
