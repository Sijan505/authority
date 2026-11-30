import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { type BrowseCity, type SectionConfig, SYNC_STALE_DAYS, sectionByDb } from "@/config/places";
import { gaasList, onGaasList, starterPicks } from "@/config/curated";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { type Filters, buildList, originFor, parseLocationCookie, toPublicDetail } from "@/lib/places/logic";
import { isOsmId, osmUrl } from "@/lib/places/osm";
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

/** The starter picks for a section and city: the Gaas list, or Baas and Kapas starter picks. */
function starterIds(section: SectionConfig, city: BrowseCity) {
  return section.key === "gaas" ? gaasList[city].map((e) => e.id) : starterPicks[`${city}|${section.key}`];
}

/** Gaas lists and detail pages show only places on the Gaas list for their city. */
const allowed = (section: SectionConfig, city: string, osmId: string) => section.key !== "gaas" || onGaasList(city, osmId);

/** A short fingerprint of a list, so a changed Gaas list is applied again. */
function fingerprint(ids: string[]) {
  let h = 5381;
  for (const ch of ids.join(",")) h = (h * 33) ^ ch.charCodeAt(0);
  return (h >>> 0).toString(36);
}

// Baas and Kapas keep their original key (applied once). Gaas includes the list's fingerprint.
export const starterKey = (section: SectionConfig, city: BrowseCity) =>
  section.key === "gaas" ? `${section.db}:${city}:${fingerprint(starterIds(section, city))}` : `${section.db}:${city}`;

/** True once the current starter picks (config/curated.ts) were added to this section and city. */
async function starterApplied(section: SectionConfig, city: BrowseCity) {
  return (await db.auditLog.count({ where: { action: "place.starter", targetId: starterKey(section, city) } })) > 0;
}

/** Adds the starter picks for a section and city (once), after any picks an admin already made. */
export async function applyStarterPicks(section: SectionConfig, city: BrowseCity) {
  const existing = await db.place.findMany({ where: { section: section.db, city, isFeatured: true }, select: { osmId: true, featuredRank: true } });
  // Places an admin already picked keep their place in the order.
  const already = new Set(existing.map((p) => p.osmId));
  // Gaas follows the ranked list: every listed place is (re)placed in list order whenever the
  // list changes. Baas and Kapas starter picks go after any picks an admin already made.
  const isGaas = section.key === "gaas";
  const ids = isGaas ? starterIds(section, city) : starterIds(section, city).filter((id) => !already.has(id));
  const lastRank = isGaas ? -1 : Math.max(-1, ...existing.map((p) => p.featuredRank ?? -1));
  const gaas = section.key === "gaas" ? gaasList[city] : [];
  const categories = Object.fromEntries(gaas.map((e) => [e.id, e.category]));
  // Places Authority verified that OpenStreetMap doesn't have: stored from the list itself.
  const listed = Object.fromEntries(
    gaas.filter((e) => !isOsmId(e.id)).map((e) => {
      const label = section.categories.find((c) => c.key === e.category)?.label ?? null;
      const record = { osmId: e.id, name: e.name, category: e.category, typeLabel: label, address: e.area ?? null, phone: null, website: null, openingHours: null, lat: null, lng: null };
      return [e.id, record];
    }),
  );
  const added = await syncPicks(db, section, city, ids, { budgetMs: 200_000, startRank: lastRank + 1, categories, listed });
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
 * The public list for a section in a city: Authority picks only, read from the database
 * (in Gaas, only those on the Gaas list). The first visit adds the starter picks in the
 * background; `syncing` is true until then.
 */
export async function listSection(section: SectionConfig, city: BrowseCity, filters: Filters) {
  const [stored, origin, applied] = await Promise.all([
    db.place.findMany({ where: { section: section.db, city, isHidden: false, isFeatured: true } }),
    currentOrigin(city),
    starterApplied(section, city),
  ]);
  const places = stored.filter((p) => allowed(section, city, p.osmId));
  const hasStarter = starterIds(section, city).length > 0;
  if (!applied && hasStarter) later(`starter:${section.db}:${city}`, `starter picks ${section.name} ${city}`, () => applyStarterPicks(section, city));
  const syncing = !applied && hasStarter && places.length === 0;

  const hiddenIds = await hiddenAmong(places.map((p) => p.osmId));
  return { origin, syncing, items: buildList({ places, hiddenIds, filters, origin }) };
}

/** A pick's detail page data, or null when hidden, not an Authority pick in this section, or (Gaas) not on the list. */
export async function placeDetail(osmId: string, section: SectionConfig, city: BrowseCity | null) {
  const rows = await db.place.findMany({ where: { osmId } });
  if (rows.some((r) => r.isHidden)) return null;
  const picks = rows.filter((r) => r.section === section.db && r.isFeatured && allowed(section, r.city, osmId));
  const row = picks.find((r) => r.city === city) ?? picks[0];
  return row ? toPublicDetail(row, isOsmId(osmId) ? osmUrl(osmId) : null) : null;
}

export const sectionLabel = (dbSection: string) => sectionByDb(dbSection)?.name ?? dbSection;
