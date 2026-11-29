// TEST FIXTURES ONLY: made-up places shaped like stored rows and Overpass (OpenStreetMap)
// elements. They exist only in tests and are never written to the database or shown to users.
import type { StoredPlace } from "@/lib/places/logic";
import type { OsmElement } from "@/lib/places/osm";

export const stored = (osmId: string, o: Partial<StoredPlace> = {}): StoredPlace => ({
  osmId,
  name: `Test place ${osmId}`,
  category: "cafe",
  typeLabel: "Café",
  address: null,
  phone: null,
  website: null,
  openingHours: null,
  lat: 27.7172,
  lng: 85.324,
  isFeatured: false,
  featuredRank: null,
  authorityNote: null,
  ...o,
});

export const element = (id: number, tags: Record<string, string>, o: Partial<OsmElement> = {}): OsmElement => ({
  type: "node",
  id,
  lat: 27.68,
  lon: 84.43,
  tags: { name: `Test place ${id}`, ...tags },
  ...o,
});
