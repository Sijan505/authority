import "server-only";
import { cookies } from "next/headers";
import { placeRatings } from "@/lib/reviews";
import { after } from "next/server";
import {
  type BrowseCity,
  type SectionConfig,
  SYNC_STALE_DAYS,
  sectionByDb,
} from "@/config/places";
import { rankedLists, starterPicks } from "@/config/curated";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import {
  type Filters,
  buildList,
  mapsUrl,
  originFor,
  parseLocationCookie,
  toPublicDetail,
} from "@/lib/places/logic";
import { isOsmId, osmUrl } from "@/lib/places/osm";
import { photoUrl } from "@/lib/photo";
import { syncPicks, syncSection } from "@/lib/places/sync";
import { canSeePlace } from "@/lib/places/submissions";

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
  const rows = await db.place.findMany({
    where: { osmId: { in: ids }, isHidden: true },
    select: { osmId: true },
    distinct: ["osmId"],
  });
  return new Set(rows.map((r) => r.osmId));
}

/** Syncs a section and city from OpenStreetMap now (admin, seed-like) and logs the outcome. */
export async function runSync(
  section: SectionConfig,
  city: BrowseCity,
  budgetMs = 200_000,
) {
  attempts.set(`sync:${section.db}:${city}`, Date.now());
  const t0 = Date.now();
  console.log(`[places] sync ${section.name} ${city} started`);
  // The budget leaves time to write rows before Vercel's 300-second function limit.
  const stored = await syncSection(db, section, city, { budgetMs });
  console.log(
    `[places] synced ${section.name} ${city}: ${stored} places in ${Math.round((Date.now() - t0) / 1000)}s`,
  );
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
      console.error(
        `[places] ${label} failed:`,
        err instanceof Error ? err.message : err,
      );
    }
  });
}

/** A section's ranked list for a city (Gaas, Kapas), or null for a section with starter picks (Baas). */
function rankedList(section: SectionConfig, city: string) {
  const lists = rankedLists[section.key];
  return lists ? (lists[city as BrowseCity] ?? []) : null;
}

/** The starter picks for a section and city: its ranked list, or the Baas starter picks. */
function starterIds(section: SectionConfig, city: BrowseCity) {
  return (
    rankedList(section, city)?.map((e) => e.id) ?? starterPicks[`${city}|baas`]
  );
}

/** Until a ranked list is applied, Gaas and Kapas show only its places (not older picks). */
const onList = (section: SectionConfig, city: string, osmId: string) =>
  rankedList(section, city)?.some((e) => e.id === osmId) ?? true;

/** A short fingerprint of a list, so a changed ranked list is applied again. */
function fingerprint(ids: string[]) {
  let h = 5381;
  for (const ch of ids.join(",")) h = (h * 33) ^ ch.charCodeAt(0);
  return (h >>> 0).toString(36);
}

// Baas keeps its original key (applied once). Gaas and Kapas include their list's fingerprint
// ("v2": lists applied before admins could edit Gaas and Kapas are applied once more).
export const starterKey = (section: SectionConfig, city: BrowseCity) =>
  rankedList(section, city)
    ? `${section.db}:${city}:v2:${fingerprint(starterIds(section, city))}`
    : `${section.db}:${city}`;

/** True once the current starter picks (config/curated.ts) were added to this section and city. */
async function starterApplied(section: SectionConfig, city: BrowseCity) {
  return (
    (await db.auditLog.count({
      where: { action: "place.starter", targetId: starterKey(section, city) },
    })) > 0
  );
}

/**
 * Adds the starter picks for a section and city. Baas: once, after any picks an admin already
 * made. Gaas and Kapas: whenever their list changes, the picks become exactly that list, in
 * its order; after that, Admin → Places adds and removes places freely.
 */
export async function applyStarterPicks(
  section: SectionConfig,
  city: BrowseCity,
) {
  const existing = await db.place.findMany({
    where: { section: section.db, city, isFeatured: true },
    select: { osmId: true, featuredRank: true },
  });
  // Places an admin already picked keep their place in the order.
  const already = new Set(existing.map((p) => p.osmId));
  const ranked = rankedList(section, city);
  if (ranked) {
    // Picks not on the list stop being picks; places Authority added by hand (a-…) are removed.
    const off = existing
      .map((p) => p.osmId)
      .filter((id) => !onList(section, city, id));
    if (off.length) {
      await db.place.deleteMany({
        where: {
          section: section.db,
          city,
          osmId: { in: off.filter((id) => !isOsmId(id)) },
        },
      });
      await db.place.updateMany({
        where: {
          section: section.db,
          city,
          osmId: { in: off.filter(isOsmId) },
        },
        data: { isFeatured: false, featuredRank: null },
      });
    }
  }
  const ids = ranked
    ? starterIds(section, city)
    : starterIds(section, city).filter((id) => !already.has(id));
  const lastRank = ranked
    ? -1
    : Math.max(-1, ...existing.map((p) => p.featuredRank ?? -1));
  const entries = ranked ?? [];
  const categories = Object.fromEntries(entries.map((e) => [e.id, e.category]));
  // Places Authority verified that OpenStreetMap doesn't have: stored from the list itself.
  const listed = Object.fromEntries(
    entries
      .filter((e) => !isOsmId(e.id))
      .map((e) => {
        const label =
          section.categories.find((c) => c.key === e.category)?.label ?? null;
        const record = {
          osmId: e.id,
          name: e.name,
          category: e.category,
          typeLabel: label,
          address: e.area ?? null,
          phone: e.phone ?? null,
          website: null,
          openingHours: null,
          lat: e.lat ?? null,
          lng: e.lng ?? null,
        };
        return [e.id, record];
      }),
  );
  const added = await syncPicks(db, section, city, ids, {
    budgetMs: 200_000,
    startRank: lastRank + 1,
    categories,
    listed,
  });
  await audit(db, {
    actorId: null,
    action: "place.starter",
    targetType: "place",
    targetId: starterKey(section, city),
    details: { added, of: ids.length },
  });
  console.log(
    `[places] starter picks ${section.name} ${city}: ${added} of ${ids.length}`,
  );
  return added;
}

/** For Admin → Places: syncs the full catalogue in the background when empty or a week old. */
export async function refreshCatalogueIfStale(
  section: SectionConfig,
  city: BrowseCity,
) {
  const newest = await db.place.aggregate({
    where: { section: section.db, city, isFeatured: false },
    _max: { cachedAt: true },
  });
  const lastSync = newest._max.cachedAt?.getTime() ?? 0;
  if (Date.now() - lastSync > STALE_MS)
    later(`sync:${section.db}:${city}`, `sync ${section.name} ${city}`, () =>
      runSync(section, city),
    );
  return lastSync === 0;
}

/**
 * The public list for a section in a city: Authority picks only, read from the database.
 * The first visit adds the starter picks in the background; `syncing` is true until then.
 */
export async function listSection(
  section: SectionConfig,
  city: BrowseCity,
  filters: Filters,
) {
  const [stored, origin, applied] = await Promise.all([
    db.place.findMany({
      where: {
        section: section.db,
        city,
        isHidden: false,
        OR: [{ isFeatured: true }, { addedById: { not: null } }],
      },
      include: {
        addedBy: { select: adderSelect },
        photos: {
          select: { id: true },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    currentOrigin(city),
    starterApplied(section, city),
  ]);
  const hasStarter = starterIds(section, city).length > 0;
  // Until a (changed) Gaas or Kapas list is applied, older picks off the list stay out of sight.
  const places =
    applied || !hasStarter
      ? stored
      : stored.filter((p) => p.addedById || onList(section, city, p.osmId));
  if (!applied && hasStarter)
    later(
      `starter:${section.db}:${city}`,
      `starter picks ${section.name} ${city}`,
      () => applyStarterPicks(section, city),
    );
  const syncing = !applied && hasStarter && places.length === 0;

  const [hiddenIds, ratings] = await Promise.all([
    hiddenAmong(places.map((p) => p.osmId)),
    placeRatings(places.map((p) => p.id)),
  ]);
  const byId = new Map(places.map((p) => [p.osmId, p]));
  const items = buildList({ places, hiddenIds, filters, origin }).map(
    (item) => {
      const row = byId.get(item.placeId)!;
      return {
        ...item,
        cover: row.photos[0] ? placePhotoUrl(row.photos[0].id) : null,
        adder: item.memberPick ? adderOf(row.addedBy) : null,
        rating: ratings.get(row.id) ?? null,
      };
    },
  );
  return { origin, syncing, items };
}

export type PlaceListItem = Awaited<
  ReturnType<typeof listSection>
>["items"][number];

const adderSelect = {
  id: true,
  name: true,
  image: true,
  photoUpdatedAt: true,
} as const;
const adderOf = (
  u: {
    id: string;
    name: string | null;
    image: string | null;
    photoUpdatedAt: Date | null;
  } | null,
) => (u ? { id: u.id, name: u.name, image: photoUrl(u) } : null);

/** A place photo's URL. Photo IDs never change, so browsers keep them. */
export const placePhotoUrl = (id: string) => `/api/place-photo/${id}`;

/**
 * A place's detail page data, or null. Members see published places; the member who added a
 * pending or rejected place, and admins, see it too (with its status). Removed places: admins only.
 */
export async function placeDetail(
  osmId: string,
  section: SectionConfig,
  viewer: { user: { id: string }; isAdmin: boolean },
) {
  const rows = await db.place.findMany({
    where: { osmId, section: section.db, addedById: { not: null } },
    include: {
      addedBy: { select: adderSelect },
      photos: {
        select: { id: true, userId: true },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      },
    },
  });
  const row = rows.find((r) => canSeePlace(r, viewer));
  if (!row) return null;
  return {
    ...toPublicDetail(row, isOsmId(osmId) ? osmUrl(osmId) : null),
    rowId: row.id,
    city: row.city,
    mapsUrl: mapsUrl(row),
    memberPick: true,
    addedById: row.addedById,
    adder: adderOf(row.addedBy),
    addedByName: row.addedByName ?? row.addedBy?.name ?? null,
    description: row.description,
    highlights: row.highlights,
    status: row.status,
    rejectReason: row.rejectReason,
    photos: row.photos.map((p) => ({
      id: p.id,
      userId: p.userId,
      url: placePhotoUrl(p.id),
    })),
  };
}

export const sectionLabel = (dbSection: string) =>
  sectionByDb(dbSection)?.name ?? dbSection;
