// Pure place-list logic: filters, distance, featured picks, hiding and the Google attribution
// every rating or review carries. No database or network here, so it is unit-tested directly.

import {
  type BrowseCity,
  type SectionConfig,
  cityCentres,
  distanceOptions,
  isBrowseCity,
  minRatingOptions,
} from "@/config/places";
import type { LatLng, NearbyRequest, PlaceDetail, PlaceReview, PlaceSummary } from "@/lib/places/google-api";

/**
 * Attached to every piece of Google data the app renders or returns. Google Maps Platform
 * terms require the source to be shown with the data; the UI renders it with
 * components/places.tsx GoogleAttribution, and API responses carry it on each item.
 */
export const GOOGLE_ATTRIBUTION = { source: "Google", text: "Source: Google", provider: "Google Maps" } as const;
export type GoogleAttributionData = typeof GOOGLE_ATTRIBUTION;

export type Origin = LatLng & { kind: "you" | "city-centre" };

export type Filters = {
  category: string | null; // a category key of the section, or null for all
  minRating: number | null;
  maxKm: number | null;
  sort: "rating" | "distance";
};

export type FeaturedRow = { googlePlaceId: string; featuredRank: number | null; authorityNote: string | null; lat: number | null; lng: number | null };

export type ListItem = {
  attribution: GoogleAttributionData;
  placeId: string;
  name: string;
  type: string | null;
  category: string | null; // category key
  categoryLabel: string | null;
  rating: number | null;
  reviewCount: number;
  distanceKm: number | null;
  distanceFrom: Origin["kind"];
  mapsUri: string | null;
  authorityPick: boolean;
  authorityNote: string | null;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Reads list filters from search params, ignoring anything that isn't an offered option. */
export function parseFilters(section: SectionConfig, sp: Record<string, string | string[] | undefined>): Filters {
  const category = one(sp.category);
  const minRating = Number(one(sp.minRating));
  const maxKm = Number(one(sp.maxKm));
  return {
    category: section.categories.some((c) => c.key === category) ? category! : null,
    minRating: (minRatingOptions as readonly number[]).includes(minRating) ? minRating : null,
    maxKm: (distanceOptions as readonly number[]).includes(maxKm) ? maxKm : null,
    sort: one(sp.sort) === "distance" ? "distance" : "rating",
  };
}

/**
 * The city whose places a user sees: the one they chose at onboarding. Users whose city is
 * "Other" (or who haven't chosen yet) pick one of the covered cities with ?city=.
 */
export function resolveCity(userCity: string | null | undefined, requested: unknown): { city: BrowseCity | null; canPick: boolean } {
  if (isBrowseCity(userCity)) return { city: userCity, canPick: false };
  return { city: isBrowseCity(requested) ? requested : null, canPick: true };
}

/** Parses the "lat,lng" location cookie the browser sets when location access is granted. */
export function parseLocationCookie(value: string | undefined): LatLng | null {
  if (!value) return null;
  const [lat, lng] = decodeURIComponent(value).split(",").map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export function originFor(city: BrowseCity, userPosition: LatLng | null): Origin {
  if (userPosition) return { ...userPosition, kind: "you" };
  const c = cityCentres[city];
  return { lat: c.lat, lng: c.lng, kind: "city-centre" };
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: LatLng, b: LatLng) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number | null, from: Origin["kind"]) {
  if (km === null) return null;
  const n = km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
  return from === "you" ? `${n} away` : `${n} from city centre`;
}

/** The Authority category a Google place belongs to in this section, or null. */
export function categoryOf(section: SectionConfig, place: Pick<PlaceSummary, "primaryType" | "types">) {
  if (place.primaryType) {
    const byPrimary = section.categories.find((c) => c.googleTypes.includes(place.primaryType!));
    if (byPrimary) return byPrimary;
  }
  return section.categories.find((c) => c.googleTypes.some((t) => place.types.includes(t))) ?? null;
}

/** The Nearby Search request for a section in a city, optionally narrowed to one category. */
export function nearbyRequest(section: SectionConfig, city: BrowseCity, category: string | null): NearbyRequest {
  const c = cityCentres[city];
  const cats = category ? section.categories.filter((x) => x.key === category) : section.categories;
  return {
    includedTypes: [...new Set(cats.flatMap((x) => x.googleTypes))],
    maxResultCount: 20,
    rankPreference: "POPULARITY",
    languageCode: "en",
    regionCode: "np",
    locationRestriction: { circle: { center: { latitude: c.lat, longitude: c.lng }, radius: c.radiusMeters } },
  };
}

/**
 * Builds the public list: Google results plus Authority's featured picks, without hidden
 * or permanently closed places, filtered, then picks first (in admin order) and the rest
 * by rating (highest first, then most reviews) or by distance.
 */
export function buildList(input: {
  section: SectionConfig;
  results: PlaceSummary[];
  featured: { row: FeaturedRow; place: PlaceSummary }[];
  hiddenIds: Set<string>;
  filters: Filters;
  origin: Origin;
}): ListItem[] {
  const { section, results, featured, hiddenIds, filters, origin } = input;
  const picks = [...featured].sort((a, b) => (a.row.featuredRank ?? 0) - (b.row.featuredRank ?? 0));
  const pickIds = new Set(picks.map((p) => p.row.googlePlaceId));

  const toItem = (place: PlaceSummary, row: FeaturedRow | null): ListItem => {
    const cat = categoryOf(section, place);
    const loc = place.location ?? (row && row.lat !== null && row.lng !== null ? { lat: row.lat, lng: row.lng } : null);
    return {
      attribution: GOOGLE_ATTRIBUTION,
      placeId: place.id,
      name: place.name,
      type: place.typeLabel ?? cat?.label ?? null,
      category: cat?.key ?? null,
      categoryLabel: cat?.label ?? null,
      rating: place.rating,
      reviewCount: place.reviewCount,
      distanceKm: loc ? Math.round(distanceKm(origin, loc) * 10) / 10 : null,
      distanceFrom: origin.kind,
      mapsUri: place.mapsUri,
      authorityPick: row !== null,
      authorityNote: row?.authorityNote ?? null,
    };
  };

  const visible = (p: PlaceSummary) => !hiddenIds.has(p.id) && p.businessStatus !== "CLOSED_PERMANENTLY";
  const passes = (i: ListItem) =>
    (!filters.category || i.category === filters.category) &&
    (filters.minRating === null || (i.rating ?? 0) >= filters.minRating) &&
    (filters.maxKm === null || (i.distanceKm !== null && i.distanceKm <= filters.maxKm));

  const pickItems = picks.filter((p) => visible(p.place)).map((p) => toItem(p.place, p.row)).filter(passes);

  const seen = new Set<string>();
  const rest = results
    .filter((p) => visible(p) && !pickIds.has(p.id) && !seen.has(p.id) && seen.add(p.id))
    .map((p) => toItem(p, null))
    .filter(passes)
    .sort((a, b) =>
      filters.sort === "distance"
        ? (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
        : (b.rating ?? 0) - (a.rating ?? 0) || b.reviewCount - a.reviewCount,
    );

  return [...pickItems, ...rest];
}

export type PublicReview = PlaceReview & { attribution: GoogleAttributionData };

export type PublicDetail = {
  attribution: GoogleAttributionData;
  placeId: string;
  name: string;
  type: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  openNow: boolean | null;
  hours: string[];
  rating: number | null;
  reviewCount: number;
  mapsUri: string;
  reviews: PublicReview[];
  authorityPick: boolean;
  authorityNote: string | null;
};

export function mapsLink(placeId: string, mapsUri: string | null) {
  return mapsUri ?? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`;
}

/** The detail page and API payload; the place and each review carry the Google attribution. */
export function toPublicDetail(place: PlaceDetail, pick: { authorityNote: string | null } | null): PublicDetail {
  return {
    attribution: GOOGLE_ATTRIBUTION,
    placeId: place.id,
    name: place.name,
    type: place.typeLabel,
    address: place.address,
    phone: place.phone,
    website: place.website,
    openNow: place.openNow,
    hours: place.hours,
    rating: place.rating,
    reviewCount: place.reviewCount,
    mapsUri: mapsLink(place.id, place.mapsUri),
    reviews: place.reviews.map((r) => ({ ...r, attribution: GOOGLE_ATTRIBUTION })),
    authorityPick: pick !== null,
    authorityNote: pick?.authorityNote ?? null,
  };
}
