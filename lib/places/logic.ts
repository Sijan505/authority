// Pure place-list logic: filters, distance, featured picks, hiding and the OpenStreetMap
// attribution every list and page carries. No database or network here, so it is unit-tested directly.

import {
  type BrowseCity,
  type SectionConfig,
  cityCentres,
  distanceOptions,
  isBrowseCity,
} from "@/config/places";

export type LatLng = { lat: number; lng: number };

/**
 * OpenStreetMap's licence (ODbL) requires "© OpenStreetMap contributors" wherever its data
 * is shown. The UI renders it with components/places.tsx OsmAttribution, and API responses
 * carry it on each place.
 */
export const OSM_ATTRIBUTION = {
  source: "OpenStreetMap",
  text: "Source: OpenStreetMap",
  copyright: "© OpenStreetMap contributors",
  licenseUrl: "https://www.openstreetmap.org/copyright",
} as const;
export type OsmAttributionData = typeof OSM_ATTRIBUTION;

/** Places Authority verified itself (not from OpenStreetMap) carry this instead. */
export const LISTED_ATTRIBUTION = {
  source: "Authority",
  text: "Verified by Authority",
  copyright: null,
  licenseUrl: null,
} as const;
/** Places a member added as their own pick carry this. */
export const MEMBER_ATTRIBUTION = {
  source: "Member",
  text: "Added by a member",
  copyright: null,
  licenseUrl: null,
} as const;
export type AttributionData =
  OsmAttributionData | typeof LISTED_ATTRIBUTION | typeof MEMBER_ATTRIBUTION;

/** Authority-listed IDs start with "a-", member-added with "m-"; OpenStreetMap IDs with n, w or r. */
const attributionFor = (id: string): AttributionData =>
  id.startsWith("a-")
    ? LISTED_ATTRIBUTION
    : id.startsWith("m-")
      ? MEMBER_ATTRIBUTION
      : OSM_ATTRIBUTION;

export type Origin = LatLng & { kind: "you" | "city-centre" };

export type Filters = {
  category: string | null; // a category key of the section, or null for all
  maxKm: number | null;
  sort: "order" | "distance"; // Authority's own order, or nearest first
};

/** The stored place columns lists and detail pages use. */
export type StoredPlace = {
  osmId: string;
  name: string;
  category: string | null;
  typeLabel: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  openingHours: string | null;
  lat: number | null;
  lng: number | null;
  isFeatured: boolean;
  featuredRank: number | null;
  authorityNote: string | null;
  addedById?: string | null; // set on a member's own pick
  description?: string | null; // the member's words
};

export type ListItem = {
  attribution: AttributionData;
  placeId: string;
  name: string;
  type: string | null;
  category: string | null;
  distanceKm: number | null;
  distanceFrom: Origin["kind"];
  authorityPick: boolean;
  authorityNote: string | null;
  memberPick: boolean;
  memberNote: string | null;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Reads list filters from search params, ignoring anything that isn't an offered option. */
export function parseFilters(
  section: SectionConfig,
  sp: Record<string, string | string[] | undefined>,
): Filters {
  const category = one(sp.category);
  const maxKm = Number(one(sp.maxKm));
  return {
    category: section.categories.some((c) => c.key === category)
      ? category!
      : null,
    maxKm: (distanceOptions as readonly number[]).includes(maxKm)
      ? maxKm
      : null,
    sort: one(sp.sort) === "distance" ? "distance" : "order",
  };
}

/**
 * The city whose places a user sees: the one they chose at onboarding. Users whose city is
 * "Other" (or who haven't chosen yet) pick one of the covered cities with ?city=. Admins
 * (anyCity) always pick, so they can open every city in config/places.ts, new ones included.
 */
export function resolveCity(
  userCity: string | null | undefined,
  requested: unknown,
  anyCity = false,
): { city: BrowseCity | null; canPick: boolean } {
  if (!anyCity && isBrowseCity(userCity)) return { city: userCity, canPick: false };
  return { city: isBrowseCity(requested) ? requested : null, canPick: true };
}

/** Parses the "lat,lng" location cookie the browser sets when location access is granted. */
export function parseLocationCookie(value: string | undefined): LatLng | null {
  if (!value) return null;
  const [lat, lng] = decodeURIComponent(value).split(",").map(Number);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  )
    return null;
  return { lat, lng };
}

export function originFor(
  city: BrowseCity,
  userPosition: LatLng | null,
): Origin {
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
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number | null, from: Origin["kind"]) {
  if (km === null) return null;
  const n =
    km < 1
      ? `${Math.round(km * 1000)} m`
      : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
  return from === "you" ? `${n} away` : `${n} from city centre`;
}

/**
 * Builds a list of Authority picks (in admin order, or nearest first), then members' own picks
 * (in the order given, newest first from the database, or nearest first), without hidden places,
 * filtered by category and distance. `includeAll` adds the other stored places after them
 * (nearest first), for admin use.
 */
export function buildList(input: {
  places: StoredPlace[];
  hiddenIds: Set<string>;
  filters: Filters;
  origin: Origin;
  limit?: number;
  includeAll?: boolean;
}): ListItem[] {
  const {
    places,
    hiddenIds,
    filters,
    origin,
    limit = 100,
    includeAll = false,
  } = input;
  const toItem = (p: StoredPlace): ListItem => ({
    attribution: attributionFor(p.osmId),
    placeId: p.osmId,
    name: p.name,
    type: p.typeLabel,
    category: p.category,
    distanceKm:
      p.lat !== null && p.lng !== null
        ? Math.round(distanceKm(origin, { lat: p.lat, lng: p.lng }) * 10) / 10
        : null,
    distanceFrom: origin.kind,
    authorityPick: p.isFeatured,
    authorityNote: p.isFeatured ? p.authorityNote : null,
    memberPick: !p.isFeatured && !!p.addedById,
    memberNote: !p.isFeatured && p.addedById ? (p.description ?? null) : null,
  });
  const passes = (i: ListItem) =>
    (!filters.category || i.category === filters.category) &&
    (filters.maxKm === null ||
      (i.distanceKm !== null && i.distanceKm <= filters.maxKm));

  const seen = new Set<string>();
  const items = places
    .filter(
      (p) =>
        !hiddenIds.has(p.osmId) && !seen.has(p.osmId) && !!seen.add(p.osmId),
    )
    .map(toItem)
    .filter(passes);
  const rank = new Map(places.map((p) => [p.osmId, p.featuredRank ?? 0]));

  const nearest = (a: ListItem, b: ListItem) =>
    (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity);
  const picks = items
    .filter((i) => i.authorityPick)
    .sort(
      filters.sort === "distance"
        ? nearest
        : (a, b) => rank.get(a.placeId)! - rank.get(b.placeId)!,
    );
  const members = items.filter((i) => i.memberPick);
  if (filters.sort === "distance") members.sort(nearest);
  const rest = includeAll
    ? items.filter((i) => !i.authorityPick && !i.memberPick).sort(nearest)
    : [];
  return [...picks, ...members, ...rest].slice(0, limit);
}

export type PublicDetail = {
  attribution: AttributionData;
  placeId: string;
  name: string;
  type: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  openingHours: string | null;
  osmUrl: string | null; // null for places Authority listed itself
  authorityPick: boolean;
  authorityNote: string | null;
};

/**
 * A link that opens the place in Google Maps: the Maps app on a phone that has it, otherwise
 * maps in the browser. A plain Maps URL, so no API key and no cost. Uses the map position when
 * there is one, else the name and address; null when there is neither.
 */
export function mapsUrl(place: {
  name: string;
  address: string | null;
  city: string;
  lat: number | null;
  lng: number | null;
}) {
  const query =
    place.lat !== null && place.lng !== null
      ? `${place.lat},${place.lng}`
      : place.address
        ? `${place.name}, ${place.address}, ${place.city}, Nepal`
        : null;
  return query
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
    : null;
}

/** The detail page and API payload, carrying its attribution (OpenStreetMap, or Authority). */
export function toPublicDetail(
  place: StoredPlace,
  osmUrl: string | null,
): PublicDetail {
  return {
    attribution: attributionFor(place.osmId),
    placeId: place.osmId,
    name: place.name,
    type: place.typeLabel,
    address: place.address,
    phone: place.phone,
    website: place.website,
    openingHours: place.openingHours,
    osmUrl,
    authorityPick: place.isFeatured,
    authorityNote: place.isFeatured ? place.authorityNote : null,
  };
}
