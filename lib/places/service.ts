import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { type BrowseCity, type SectionConfig, SYNC_STALE_DAYS, sectionByDb } from "@/config/places";
import { starterPicks } from "@/config/curated";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { type Filters, buildList, originFor, parseLocationCookie, toPublicDetail } from "@/lib/places/logic";
import { osmUrl } from "@/lib/places/osm";
import { syncPicks, syncSection } from "@/lib/places/sync";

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
  attempts.set(`sync:${section.db}:${city}`, Date.now());
  const t0 = Date.now();
  console.log(`[places] sync ${section.name} ${city} started`);
  // The budget leaves time to write rows before Vercel's 300-second function limit.
  const stored = await syncSection(db, section, city, { budgetMs });
  console.log(`[places] synced ${section.name} ${city}: ${stored} places in ${Math.round((Date.now() - t0) / 1000)}s`);
  return stored;
}

/** Runs `job` after the response is sent, unless it was tried recently on this server. */
function later(key: string, label: string, job: () => Promise<unknown>) {
  if (Date.now() - (attempts.get(key) ?? 0) < RETRY_MS) return;
  attempts.set(key, Date.now());
  after(async () => {
    try {
      await job();
    } catch (err) {
      console.error(`[places] ${label} failed:`, err instanceof Error ? err.message : err);
    }
  });
}

const starterKey = (section: SectionConfig, city: BrowseCity) => `${section.db}:${city}`;

/** True once the starter picks (config/curated.ts) were added to this section and city. */
async function starterApplied(section: SectionConfig, city: BrowseCity) {
  return (await db.auditLog.count({ where: { action: "place.starter", targetId: starterKey(section, city) } })) > 0;
}

/** Adds the starter picks for a section and city (once), after any picks an admin already made. */
export async function applyStarterPicks(section: SectionConfig, city: BrowseCity) {
  const existing = await db.place.findMany({ where: { section: section.db, city, isFeatured: true }, select: { osmId: true, featuredRank: true } });
  // Places an admin already picked keep their place in the order.
  const already = new Set(existing.map((p) => p.osmId));
  const ids = (starterPicks[`${city}|${section.key}`] ?? []).filter((id) => !already.has(id));
  const lastRank = Math.max(-1, ...existing.map((p) => p.featuredRank ?? -1));
  const added = await syncPicks(db, section, city, ids, { budgetMs: 200_000, startRank: lastRank + 1 });
  await audit(db, { actorId: null, action: "place.starter", targetType: "place", targetId: starterKey(section, city), details: { added, of: ids.length } });
  console.log(`[places] starter picks ${section.name} ${city}: ${added} of ${ids.length}`);
  return added;
}

/** For Admin → Places: syncs the full catalogue in the background when empty or a week old. */
export async function refreshCatalogueIfStale(section: SectionConfig, city: BrowseCity) {
  const newest = await db.place.aggregate({ where: { section: section.db, city, isFeatured: false }, _max: { cachedAt: true } });
  const lastSync = newest._max.cachedAt?.getTime() ?? 0;
  if (Date.now() - lastSync > STALE_MS) later(`sync:${section.db}:${city}`, `sync ${section.name} ${city}`, () => runSync(section, city));
  return lastSync === 0;
}

/**
 * The public list for a section in a city: Authority picks only, read from the database.
 * The first visit adds the starter picks in the background; `syncing` is true until then.
 */
export async function listSection(section: SectionConfig, city: BrowseCity, filters: Filters) {
  const [places, origin, applied] = await Promise.all([
    db.place.findMany({ where: { section: section.db, city, isHidden: false, isFeatured: true } }),
    currentOrigin(city),
    starterApplied(section, city),
  ]);
  const hasStarter = (starterPicks[`${city}|${section.key}`] ?? []).length > 0;
  if (!applied && hasStarter) later(`starter:${section.db}:${city}`, `starter picks ${section.name} ${city}`, () => applyStarterPicks(section, city));
  const syncing = !applied && hasStarter && places.length === 0;

  const hiddenIds = await hiddenAmong(places.map((p) => p.osmId));
  return { origin, syncing, items: buildList({ places, hiddenIds, filters, origin }) };
}

/** A pick's detail page data, or null when hidden or not an Authority pick in this section. */
export async function placeDetail(osmId: string, section: SectionConfig, city: BrowseCity | null) {
  const rows = await db.place.findMany({ where: { osmId } });
  if (rows.some((r) => r.isHidden)) return null;
  const picks = rows.filter((r) => r.section === section.db && r.isFeatured);
  const row = picks.find((r) => r.city === city) ?? picks[0];
  return row ? toPublicDetail(row, osmUrl(osmId)) : null;
}

export const sectionLabel = (dbSection: string) => sectionByDb(dbSection)?.name ?? dbSection;
