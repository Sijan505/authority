// Google Places API (New) client. The key is passed in by the caller, which reads it from
// the server environment (lib/places/google.ts, prisma/seed-places.ts): it is sent only in
// the X-Goog-Api-Key request header, never in a URL, log line, error or response.
//
// Nothing here is cached: Google's terms allow storing only place IDs (and lat/lng for up to
// 30 days), so names, ratings and reviews are fetched fresh for every view.

const BASE = "https://places.googleapis.com/v1";
const TIMEOUT_MS = 8000;

export type PlacesErrorReason = "no-key" | "http" | "timeout" | "network" | "not-found";

export class PlacesError extends Error {
  constructor(
    public reason: PlacesErrorReason,
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "PlacesError";
  }
}

export type LatLng = { lat: number; lng: number };

/** The fields a list needs. */
export type PlaceSummary = {
  id: string;
  name: string;
  typeLabel: string | null;
  primaryType: string | null;
  types: string[];
  rating: number | null;
  reviewCount: number;
  location: LatLng | null;
  mapsUri: string | null;
  businessStatus: string | null;
};

export type PlaceReview = {
  authorName: string;
  authorUri: string | null;
  authorPhotoUri: string | null;
  rating: number | null;
  publishTime: string | null;
  relativeTime: string | null;
  text: string;
  reviewUri: string | null;
};

export type PlaceDetail = PlaceSummary & {
  address: string | null;
  phone: string | null;
  website: string | null;
  openNow: boolean | null;
  hours: string[];
  reviews: PlaceReview[];
};

const SUMMARY_FIELDS = ["id", "displayName", "primaryType", "primaryTypeDisplayName", "types", "rating", "userRatingCount", "location", "googleMapsUri", "businessStatus"];
const DETAIL_FIELDS = [
  ...SUMMARY_FIELDS,
  "formattedAddress",
  "nationalPhoneNumber",
  "internationalPhoneNumber",
  "websiteUri",
  "regularOpeningHours",
  "currentOpeningHours.openNow",
  "reviews",
];

export type NearbyRequest = {
  includedTypes: string[];
  maxResultCount: number;
  rankPreference: "POPULARITY" | "DISTANCE";
  languageCode: string;
  regionCode: string;
  locationRestriction: { circle: { center: { latitude: number; longitude: number }; radius: number } };
};

/** Google place IDs are URL-safe base64-ish strings; reject anything else before calling Google. */
export function isPlaceId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Za-z0-9_-]{10,300}$/.test(id);
}

async function call(key: string | undefined, path: string, fields: string[], init: RequestInit = {}): Promise<unknown> {
  if (!key) throw new PlacesError("no-key", "GOOGLE_PLACES_API_KEY is not set.");
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": fields.join(",") },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const timeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new PlacesError(timeout ? "timeout" : "network", timeout ? "Google Places timed out." : "Could not reach Google Places.");
  }
  if (res.status === 404) throw new PlacesError("not-found", "Google has no place with that ID.", 404);
  if (!res.ok) {
    // Google's error bodies describe the problem (quota, billing, bad field) and never echo the key.
    let detail = "";
    try {
      const body = (await res.json()) as { error?: { status?: string; message?: string } };
      detail = [body.error?.status, body.error?.message].filter(Boolean).join(": ").slice(0, 300);
    } catch {}
    throw new PlacesError("http", `Google Places returned ${res.status}${detail ? ` (${detail})` : ""}.`, res.status);
  }
  return res.json();
}

type RawPlace = {
  id?: string;
  displayName?: { text?: string };
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  types?: string[];
  rating?: number;
  userRatingCount?: number;
  location?: { latitude?: number; longitude?: number };
  googleMapsUri?: string;
  businessStatus?: string;
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  currentOpeningHours?: { openNow?: boolean };
  reviews?: {
    rating?: number;
    publishTime?: string;
    relativePublishTimeDescription?: string;
    text?: { text?: string };
    originalText?: { text?: string };
    googleMapsUri?: string;
    authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
  }[];
};

function toSummary(p: RawPlace): PlaceSummary | null {
  if (!p.id || !p.displayName?.text) return null;
  const lat = p.location?.latitude;
  const lng = p.location?.longitude;
  return {
    id: p.id,
    name: p.displayName.text,
    typeLabel: p.primaryTypeDisplayName?.text ?? null,
    primaryType: p.primaryType ?? null,
    types: p.types ?? [],
    rating: typeof p.rating === "number" ? p.rating : null,
    reviewCount: p.userRatingCount ?? 0,
    location: typeof lat === "number" && typeof lng === "number" ? { lat, lng } : null,
    mapsUri: p.googleMapsUri ?? null,
    businessStatus: p.businessStatus ?? null,
  };
}

function toDetail(p: RawPlace): PlaceDetail | null {
  const summary = toSummary(p);
  if (!summary) return null;
  const reviews: PlaceReview[] = (p.reviews ?? [])
    .map((r) => ({
      authorName: r.authorAttribution?.displayName || "A Google user",
      authorUri: r.authorAttribution?.uri ?? null,
      authorPhotoUri: r.authorAttribution?.photoUri ?? null,
      rating: typeof r.rating === "number" ? r.rating : null,
      publishTime: r.publishTime ?? null,
      relativeTime: r.relativePublishTimeDescription ?? null,
      // Shown as Google returns it, never edited.
      text: r.text?.text ?? r.originalText?.text ?? "",
      reviewUri: r.googleMapsUri ?? null,
    }))
    // Most recent first.
    .sort((a, b) => (b.publishTime ?? "").localeCompare(a.publishTime ?? ""));
  return {
    ...summary,
    address: p.formattedAddress ?? null,
    phone: p.nationalPhoneNumber ?? p.internationalPhoneNumber ?? null,
    website: p.websiteUri ?? null,
    openNow: p.currentOpeningHours?.openNow ?? null,
    hours: p.regularOpeningHours?.weekdayDescriptions ?? [],
    reviews,
  };
}

/** Nearby Search (New): up to 20 places of the given types inside a circle. */
export async function searchNearby(key: string | undefined, request: NearbyRequest): Promise<PlaceSummary[]> {
  const data = (await call(key, "/places:searchNearby", SUMMARY_FIELDS.map((f) => `places.${f}`), {
    method: "POST",
    body: JSON.stringify(request),
  })) as { places?: RawPlace[] };
  return (data.places ?? []).map(toSummary).filter((p): p is PlaceSummary => p !== null);
}

/** Place Details (New) with only the fields a list needs. */
export async function getPlaceSummary(key: string | undefined, id: string): Promise<PlaceSummary | null> {
  if (!isPlaceId(id)) throw new PlacesError("not-found", "That isn't a Google place ID.");
  return toSummary((await call(key, `/places/${encodeURIComponent(id)}?languageCode=en&regionCode=np`, SUMMARY_FIELDS)) as RawPlace);
}

/** Place Details (New): contact details, hours and up to five reviews. */
export async function getPlaceDetail(key: string | undefined, id: string): Promise<PlaceDetail | null> {
  if (!isPlaceId(id)) throw new PlacesError("not-found", "That isn't a Google place ID.");
  return toDetail((await call(key, `/places/${encodeURIComponent(id)}?languageCode=en&regionCode=np`, DETAIL_FIELDS)) as RawPlace);
}

/** Current ID and lat/lng only, for the scheduled refresh. Google may return a newer ID. */
export async function getPlaceLocation(key: string | undefined, id: string): Promise<{ id: string; location: LatLng | null }> {
  if (!isPlaceId(id)) throw new PlacesError("not-found", "That isn't a Google place ID.");
  const p = (await call(key, `/places/${encodeURIComponent(id)}`, ["id", "location"])) as RawPlace;
  const lat = p.location?.latitude;
  const lng = p.location?.longitude;
  return { id: p.id ?? id, location: typeof lat === "number" && typeof lng === "number" ? { lat, lng } : null };
}
