// TEST FIXTURES ONLY: made-up places shaped like Google Places API (New) responses.
// They exist only in tests and are never written to the database or shown to users.
import type { PlaceSummary } from "@/lib/places/google-api";

export const place = (id: string, o: Partial<PlaceSummary> = {}): PlaceSummary => ({
  id,
  name: `Test place ${id}`,
  typeLabel: "Café",
  primaryType: "cafe",
  types: ["cafe", "food"],
  rating: 4,
  reviewCount: 100,
  location: { lat: 27.7172, lng: 85.324 },
  mapsUri: `https://maps.google.com/?cid=${id}`,
  businessStatus: "OPERATIONAL",
  ...o,
});

/** A raw Nearby Search / Place Details JSON place. */
export const rawPlace = (id: string, o: Record<string, unknown> = {}) => ({
  id,
  displayName: { text: `Test place ${id}` },
  primaryType: "cafe",
  primaryTypeDisplayName: { text: "Café" },
  types: ["cafe"],
  rating: 4.2,
  userRatingCount: 50,
  location: { latitude: 27.68, longitude: 84.43 },
  googleMapsUri: `https://maps.google.com/?cid=${id}`,
  businessStatus: "OPERATIONAL",
  ...o,
});
