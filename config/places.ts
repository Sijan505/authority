// Place discovery: the Gaas, Baas and Kapas sections, their categories and the cities
// Authority covers. Places come from OpenStreetMap; `osm` lists the tags each category matches.

import type { featuredCities } from "@/config/site";

export type SectionKey = "gaas" | "baas" | "kapas";
export type DbSection = "GAAS" | "BAAS" | "KAPAS";

/** An OpenStreetMap tag a category matches, e.g. ["amenity", "cafe"]. */
export type OsmTag = readonly [key: string, value: string];
export type Category = { key: string; label: string; osm: OsmTag[] };

export type SectionConfig = {
  key: SectionKey;
  db: DbSection;
  name: string;
  kicker: string;
  description: string;
  categories: Category[];
};

export const placeSections: SectionConfig[] = [
  {
    key: "gaas",
    db: "GAAS",
    name: "Gaas",
    kicker: "Taste",
    description: "Highly rated cafés, bakeries, restaurants and fine dining, picked by Authority.",
    // Only places on the Gaas list (config/curated.ts) are shown. Fine dining has no
    // OpenStreetMap tag, so that category comes from the list, never from a sync.
    categories: [
      { key: "cafe", label: "Café", osm: [["amenity", "cafe"]] },
      { key: "bakery", label: "Bakery", osm: [["shop", "bakery"], ["shop", "pastry"]] },
      { key: "restaurant", label: "Restaurant", osm: [["amenity", "restaurant"]] },
      { key: "fine-dining", label: "Fine dining", osm: [] },
    ],
  },
  {
    key: "baas",
    db: "BAAS",
    name: "Baas",
    kicker: "Stay",
    description: "The finest hotels and resorts, picked by Authority.",
    categories: [
      { key: "hotel", label: "Hotel", osm: [["tourism", "hotel"]] },
      { key: "resort", label: "Resort", osm: [["leisure", "resort"]] },
      { key: "guest-house", label: "Guest house", osm: [["tourism", "guest_house"]] },
    ],
  },
  {
    key: "kapas",
    db: "KAPAS",
    name: "Kapas",
    kicker: "Clothes",
    description: "Premium fashion, custom suits and unique finds, picked by Authority.",
    // Only stores on the Kapas list (config/curated.ts) are shown, with the list's category.
    categories: [
      { key: "premium", label: "Premium fashion", osm: [["shop", "clothes"], ["shop", "fashion"]] },
      { key: "suits", label: "Custom suits", osm: [["shop", "tailor"], ["craft", "tailor"]] },
      { key: "unique", label: "Unique and thrift", osm: [["shop", "boutique"], ["shop", "second_hand"]] },
    ],
  },
];

/** The cities with place guides (a member in any other city chooses one of these). */
export type BrowseCity = (typeof featuredCities)[number];

/** The cities with place lists, and the area synced around each. Distances fall back to these centres. */
export const cityCentres: Record<BrowseCity, { lat: number; lng: number; radiusMeters: number }> = {
  Kathmandu: { lat: 27.7172, lng: 85.324, radiusMeters: 7000 },
  // Bharatpur, with a radius wide enough to take in Sauraha by the national park.
  Chitwan: { lat: 27.6833, lng: 84.4333, radiusMeters: 20000 },
  Pokhara: { lat: 28.2096, lng: 83.9856, radiusMeters: 8000 },
};

export const browseCities = Object.keys(cityCentres) as BrowseCity[];

export const distanceOptions = [1, 3, 5, 10, 25] as const;

/** A section and city is synced from OpenStreetMap again, in the background, once this old. */
export const SYNC_STALE_DAYS = 7;
/** Most places stored per section and city (nearest the centre first). */
export const SYNC_MAX_PLACES = 300;

export function sectionByKey(key: string) {
  return placeSections.find((s) => s.key === key) ?? null;
}

export function sectionByDb(db: string) {
  return placeSections.find((s) => s.db === db) ?? null;
}

export function isBrowseCity(city: unknown): city is BrowseCity {
  return typeof city === "string" && (browseCities as string[]).includes(city);
}
