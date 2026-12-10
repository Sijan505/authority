// Copies a section's places in a city from OpenStreetMap into the places table. Shared by the
// app (lib/places/service.ts) and the seed (prisma/seed-places.ts), so it takes the
// Prisma client as an argument and doesn't import "server-only".

import {
  type BrowseCity,
  type SectionConfig,
  SYNC_MAX_PLACES,
  cityCentres,
} from "@/config/places";
import type { PrismaClient } from "@/generated/prisma/client";
import type { DB_OMIT } from "@/lib/db-omit";
import { distanceKm } from "@/lib/places/logic";
import {
  type PlaceRecord,
  elementQuery,
  elementsQuery,
  isOsmId,
  osmIdOf,
  overpass,
  sectionQuery,
  toRecord,
} from "@/lib/places/osm";

// The app client (lib/db.ts) or a script's own, both made with DB_OMIT.
type PlaceClient = Pick<PrismaClient<never, typeof DB_OMIT>, "place">;

const fields = (r: PlaceRecord) => ({
  name: r.name,
  category: r.category,
  typeLabel: r.typeLabel,
  address: r.address,
  phone: r.phone,
  website: r.website,
  openingHours: r.openingHours,
  lat: r.lat,
  lng: r.lng,
  cachedAt: new Date(),
});

/** Fetches, stores and prunes one section in one city. Returns how many places were stored. */
export async function syncSection(
  db: PlaceClient,
  section: SectionConfig,
  city: BrowseCity,
  opts: { budgetMs?: number } = {},
) {
  const started = new Date();
  const centre = cityCentres[city];
  const seen = new Set<string>();
  const records = (
    await overpass(sectionQuery(section, city), { budgetMs: opts.budgetMs })
  )
    .map((el) => toRecord(section, el))
    .filter(
      (r): r is PlaceRecord =>
        r !== null &&
        r.category !== null &&
        !seen.has(r.osmId) &&
        !!seen.add(r.osmId),
    )
    .sort(
      (a, b) =>
        distanceKm(centre, { lat: a.lat!, lng: a.lng! }) -
        distanceKm(centre, { lat: b.lat!, lng: b.lng! }),
    )
    .slice(0, SYNC_MAX_PLACES);

  // In batches of 20 at a time: ~15 round trips for 300 places instead of 300.
  for (let i = 0; i < records.length; i += 20) {
    await Promise.all(
      records.slice(i, i + 20).map((r) =>
        db.place.upsert({
          where: {
            osmId_section_city: { osmId: r.osmId, section: section.db, city },
          },
          create: { osmId: r.osmId, section: section.db, city, ...fields(r) },
          update: fields(r),
        }),
      ),
    );
  }

  // Places gone from OpenStreetMap (closed, renamed out of scope) drop out of the list.
  // Picks and hidden places are kept so admin choices aren't lost.
  if (records.length > 0) {
    await db.place.deleteMany({
      where: {
        section: section.db,
        city,
        isFeatured: false,
        isHidden: false,
        cachedAt: { lt: started },
      },
    });
  }
  return records.length;
}

/** Looks up one OpenStreetMap place (for Admin → Add by link) and stores it in a section and city. */
export async function syncOne(
  db: PlaceClient,
  section: SectionConfig,
  city: BrowseCity,
  osmId: string,
  data: {
    isFeatured?: boolean;
    featuredRank?: number | null;
    isHidden?: boolean;
    authorityNote?: string | null;
  } = {},
) {
  const [el] = await overpass(elementQuery(osmId));
  const record = el ? toRecord(section, el) : null;
  if (!record) return null;
  return db.place.upsert({
    where: { osmId_section_city: { osmId, section: section.db, city } },
    create: { osmId, section: section.db, city, ...fields(record), ...data },
    update: { ...fields(record), ...data },
  });
}

/**
 * Adds Authority picks by OpenStreetMap ID (config/curated.ts), in the given order, after any
 * existing picks. IDs OpenStreetMap no longer has are skipped. Returns how many were added.
 */
export async function syncPicks(
  db: PlaceClient,
  section: SectionConfig,
  city: BrowseCity,
  osmIds: string[],
  opts: {
    budgetMs?: number;
    startRank?: number;
    categories?: Record<string, string>;
    listed?: Record<string, PlaceRecord>;
  } = {},
) {
  if (!osmIds.length) return 0;
  // Only OpenStreetMap IDs are looked up; Authority-listed places come with their record.
  const els = osmIds.some(isOsmId)
    ? await overpass(elementsQuery(osmIds), { budgetMs: opts.budgetMs })
    : [];
  const byId = new Map(els.map((el) => [osmIdOf(el), el]));
  let rank = opts.startRank ?? 0;
  let added = 0;
  for (const osmId of osmIds) {
    const el = byId.get(osmId);
    const record =
      opts.listed?.[osmId] ??
      (el
        ? withCategory(section, toRecord(section, el), opts.categories?.[osmId])
        : null);
    if (!record) continue;
    await db.place.upsert({
      where: { osmId_section_city: { osmId, section: section.db, city } },
      create: {
        osmId,
        section: section.db,
        city,
        ...fields(record),
        isFeatured: true,
        featuredRank: rank,
      },
      update: { ...fields(record), isFeatured: true, featuredRank: rank },
    });
    rank++;
    added++;
  }
  return added;
}

/** Sets a place's category from a curated list (e.g. Gaas "fine-dining"), keeping its cuisine. */
export function withCategory(
  section: SectionConfig,
  record: PlaceRecord | null,
  key: string | undefined,
): PlaceRecord | null {
  const cat = key ? section.categories.find((c) => c.key === key) : undefined;
  if (!record || !cat) return record;
  const cuisine = record.typeLabel?.split(" · ")[1];
  return {
    ...record,
    category: cat.key,
    typeLabel: [cat.label, cuisine].filter(Boolean).join(" · "),
  };
}
