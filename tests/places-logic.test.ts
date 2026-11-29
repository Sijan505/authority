import { describe, expect, it } from "vitest";
import { cityCentres, sectionByKey } from "@/config/places";
import { type Filters, OSM_ATTRIBUTION, buildList, distanceKm, formatDistance, originFor, parseFilters, parseLocationCookie, resolveCity, toPublicDetail } from "@/lib/places/logic";
import { isOsmId, parseOsmRef, safePhone, safeUrl, sectionQuery, toRecord } from "@/lib/places/osm";
import { element, stored } from "./fixtures";

const gaas = sectionByKey("gaas")!;
const none: Filters = { category: null, maxKm: null, sort: "distance" };
const centre = originFor("Kathmandu", null);
const K = cityCentres.Kathmandu;
const list = (o: Partial<Parameters<typeof buildList>[0]> = {}) => buildList({ places: [], hiddenIds: new Set(), filters: none, origin: centre, ...o });

describe("city", () => {
  // Acceptance 2 (unit): a Chitwan user gets Chitwan, and every section queries around Chitwan.
  it("uses the city chosen at onboarding and ignores ?city= for them", () => {
    expect(resolveCity("Chitwan", "Pokhara")).toEqual({ city: "Chitwan", canPick: false });
    for (const key of ["gaas", "baas", "kapas"]) {
      expect(sectionQuery(sectionByKey(key)!, "Chitwan")).toContain(`(around:${cityCentres.Chitwan.radiusMeters},${cityCentres.Chitwan.lat},${cityCentres.Chitwan.lng})`);
    }
  });

  it("lets 'Other' or no city pick a covered city", () => {
    expect(resolveCity("Other", undefined)).toEqual({ city: null, canPick: true });
    expect(resolveCity(null, "Pokhara")).toEqual({ city: "Pokhara", canPick: true });
    expect(resolveCity("Other", "Lalitpur")).toEqual({ city: null, canPick: true });
  });
});

describe("distance", () => {
  // Acceptance 3 (unit)
  it("is measured from the user when the browser shared a position", () => {
    const origin = originFor("Kathmandu", { lat: 27.7, lng: 85.3 });
    const [item] = list({ origin, places: [stored("n1", { lat: 27.7, lng: 85.31 })] });
    expect(item.distanceFrom).toBe("you");
    expect(item.distanceKm).toBeCloseTo(distanceKm(origin, { lat: 27.7, lng: 85.31 }), 1);
    expect(formatDistance(item.distanceKm, item.distanceFrom)).toBe("1.0 km away");
  });

  it("falls back to the city centre, labelled so, when location is denied", () => {
    const [item] = list({ places: [stored("n1", { lat: K.lat + 0.02, lng: K.lng })] });
    expect(item.distanceFrom).toBe("city-centre");
    expect(formatDistance(item.distanceKm, item.distanceFrom)).toMatch(/km from city centre$/);
  });

  it("reads only a valid lat,lng cookie", () => {
    expect(parseLocationCookie("27.700%2C85.300")).toEqual({ lat: 27.7, lng: 85.3 });
    expect(parseLocationCookie("nonsense")).toBeNull();
    expect(parseLocationCookie("200,10")).toBeNull();
    expect(parseLocationCookie(undefined)).toBeNull();
  });
});

describe("list", () => {
  const near = { lat: K.lat, lng: K.lng + 0.005 }; // ~0.5 km
  const mid = { lat: K.lat, lng: K.lng + 0.02 }; // ~2 km
  const far = { lat: K.lat, lng: K.lng + 0.08 }; // ~8 km

  it("sorts nearest first by default, or by name", () => {
    const places = [stored("n1", { name: "Zen", ...far }), stored("n2", { name: "Alpine", ...mid }), stored("n3", { name: "Momo", ...near })];
    expect(list({ places }).map((i) => i.name)).toEqual(["Momo", "Alpine", "Zen"]);
    expect(list({ places, filters: { ...none, sort: "name" } }).map((i) => i.name)).toEqual(["Alpine", "Momo", "Zen"]);
  });

  // Acceptance 6 (unit)
  it("leaves out hidden places, picks included", () => {
    const items = list({ places: [stored("n1"), stored("n2"), stored("n3", { isFeatured: true, featuredRank: 0 })], hiddenIds: new Set(["n2", "n3"]) });
    expect(items.map((i) => i.placeId)).toEqual(["n1"]);
  });

  // Acceptance 7 (unit)
  it("puts Authority picks first, in admin order, labelled, even when farther away", () => {
    const items = list({
      places: [stored("n1", near), stored("n2", { ...far, isFeatured: true, featuredRank: 1 }), stored("n3", { ...mid, isFeatured: true, featuredRank: 0, authorityNote: "Best momo" })],
    });
    expect(items.map((i) => [i.placeId, i.authorityPick])).toEqual([
      ["n3", true],
      ["n2", true],
      ["n1", false],
    ]);
    expect(items[0].authorityNote).toBe("Best momo");
    expect(items[0].attribution).toEqual(OSM_ATTRIBUTION);
  });

  // Acceptance 8 (unit)
  it("filters by category and distance, picks included", () => {
    const places = [
      stored("cafe-near", near),
      stored("cafe-far", far),
      stored("rest-near", { ...near, category: "restaurant" }),
      stored("pick-far", { ...far, isFeatured: true, featuredRank: 0 }),
    ];
    const ids = (f: Partial<Filters>) => list({ places, filters: { ...none, ...f } }).map((i) => i.placeId);
    expect(ids({})).toEqual(["pick-far", "cafe-near", "rest-near", "cafe-far"]);
    expect(ids({ category: "restaurant" })).toEqual(["rest-near"]);
    expect(ids({ maxKm: 1 })).toEqual(["cafe-near", "rest-near"]);
    expect(ids({ category: "cafe", maxKm: 1 })).toEqual(["cafe-near"]);
  });

  it("only accepts offered filter values", () => {
    expect(parseFilters(gaas, { category: "cafe", maxKm: "5", sort: "name" })).toEqual({ category: "cafe", maxKm: 5, sort: "name" });
    expect(parseFilters(gaas, { category: "hotel", maxKm: "7", sort: "x" })).toEqual(none);
  });
});

describe("OpenStreetMap data", () => {
  it("maps tags to a stored place", () => {
    const r = toRecord(gaas, element(42, { amenity: "restaurant", cuisine: "nepali;indian", phone: "+977 56-123456", website: "example.com", opening_hours: "Mo-Su 08:00-22:00", "addr:street": "Main Road", "addr:city": "Bharatpur" }));
    expect(r).toMatchObject({
      osmId: "n42",
      category: "restaurant",
      typeLabel: "Restaurant · Nepali, Indian",
      phone: "+977 56-123456",
      website: "https://example.com/",
      openingHours: "Mo-Su 08:00-22:00",
      address: "Main Road, Bharatpur",
    });
    expect(toRecord(gaas, element(1, { amenity: "cafe" }, { type: "way", lat: undefined, lon: undefined, center: { lat: 1, lon: 2 } }))).toMatchObject({ osmId: "w1", lat: 1, lng: 2 });
    expect(toRecord(gaas, { type: "node", id: 2, lat: 1, lon: 1, tags: { amenity: "cafe" } })).toBeNull(); // no name
  });

  it("only keeps safe links and phone numbers", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("http://ok.np;https://other")).toBe("http://ok.np/");
    expect(safePhone("call me")).toBeNull();
    expect(safePhone("9800000000;9811111111")).toBe("9800000000");
  });

  it("accepts OpenStreetMap links and IDs", () => {
    expect(parseOsmRef("https://www.openstreetmap.org/node/1036992014")).toBe("n1036992014");
    expect(parseOsmRef("way/77")).toBe("w77");
    expect(parseOsmRef("r5")).toBe("r5");
    expect(parseOsmRef("https://evil.example/node/1")).toBeNull();
    expect(isOsmId("n0")).toBe(false);
  });
});

describe("attribution", () => {
  // Acceptance 4 (unit): every list item and detail carries the OpenStreetMap credit.
  it("is on every list item and on the detail", () => {
    for (const i of list({ places: [stored("n1"), stored("n2")] })) expect(i.attribution.copyright).toBe("© OpenStreetMap contributors");
    const d = toPublicDetail(stored("n1"), "https://www.openstreetmap.org/node/1");
    expect(d.attribution.text).toBe("Source: OpenStreetMap");
  });
});
