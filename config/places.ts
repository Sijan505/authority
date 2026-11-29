// Place discovery: the Gaas, Baas and Kapas sections, their categories and the cities
// Authority covers. Google types are from the Places API (New) "Table A" list.

import type { cities } from "@/config/site";

export type SectionKey = "gaas" | "baas" | "kapas";
export type DbSection = "GAAS" | "BAAS" | "KAPAS";

export type Category = { key: string; label: string; googleTypes: string[] };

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
    description: "Cafés, restaurants and places to meet.",
    categories: [
      { key: "cafe", label: "Café", googleTypes: ["cafe", "coffee_shop"] },
      { key: "restaurant", label: "Restaurant", googleTypes: ["restaurant"] },
      { key: "bar", label: "Bar and meetup spot", googleTypes: ["bar", "pub"] },
    ],
  },
  {
    key: "baas",
    db: "BAAS",
    name: "Baas",
    kicker: "Stay",
    description: "Hotels, resorts and well-rated places to stay.",
    categories: [
      { key: "hotel", label: "Hotel", googleTypes: ["hotel"] },
      { key: "resort", label: "Resort", googleTypes: ["resort_hotel"] },
      { key: "guest-house", label: "Guest house", googleTypes: ["guest_house", "bed_and_breakfast"] },
    ],
  },
  {
    key: "kapas",
    db: "KAPAS",
    name: "Kapas",
    kicker: "Clothes",
    description: "Clothing stores and fashion brands.",
    categories: [
      { key: "clothing", label: "Clothing store", googleTypes: ["clothing_store"] },
      { key: "shoes-accessories", label: "Shoes and accessories", googleTypes: ["shoe_store", "jewelry_store"] },
    ],
  },
];

export type BrowseCity = Exclude<(typeof cities)[number], "Other">;

/** The cities with place lists. Distances fall back to these centres when location is off. */
export const cityCentres: Record<BrowseCity, { lat: number; lng: number; radiusMeters: number }> = {
  Kathmandu: { lat: 27.7172, lng: 85.324, radiusMeters: 7000 },
  // Bharatpur, with a radius wide enough to take in Sauraha by the national park.
  Chitwan: { lat: 27.6833, lng: 84.4333, radiusMeters: 20000 },
  Pokhara: { lat: 28.2096, lng: 83.9856, radiusMeters: 8000 },
};

export const browseCities = Object.keys(cityCentres) as BrowseCity[];

export const minRatingOptions = [3.5, 4, 4.5] as const;
export const distanceOptions = [1, 3, 5, 10, 25] as const;

/** lat/lng from Google may be kept for at most 30 days (Places API service terms). */
export const LOCATION_CACHE_MAX_DAYS = 30;
/** The scheduled job refreshes lat/lng once they are this old, well inside the limit. */
export const LOCATION_REFRESH_AFTER_DAYS = 25;

export function sectionByKey(key: string) {
  return placeSections.find((s) => s.key === key) ?? null;
}

export function sectionByDb(db: string) {
  return placeSections.find((s) => s.db === db) ?? null;
}

export function isBrowseCity(city: unknown): city is BrowseCity {
  return typeof city === "string" && (browseCities as string[]).includes(city);
}
