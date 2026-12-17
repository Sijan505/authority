import { describe, expect, it } from "vitest";
import { cityCentres, sectionByKey } from "@/config/places";
import { type Filters, OSM_ATTRIBUTION, buildList, distanceKm, formatDistance, mapsUrl, originFor, parseFilters, parseLocationCookie, resolveCity, toPublicDetail } from "@/lib/places/logic";
import { type ListEntry, kapasList, starterPicks } from "@/config/curated";
import { elementsQuery, isOsmId, isPlaceId, parseOsmRef, safePhone, safeUrl, sectionQuery, toRecord } from "@/lib/places/osm";
import { element, stored } from "./fixtures";

const gaas = sectionByKey("gaas")!;
const none: Filters = { category: null, maxKm: null, sort: "order" };
const centre = originFor("Kathmandu", null);
const K = cityCentres.Kathmandu;
const pick = (osmId: string, rank: number, o: Partial<ReturnType<typeof stored>> = {}) => stored(osmId, { isFeatured: true, featuredRank: rank, ...o });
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

  it("lets admins open every covered city, whatever their own city is", () => {
    for (const c of Object.keys(cityCentres)) expect(resolveCity("Chitwan", c, true)).toEqual({ city: c, canPick: true });
    expect(resolveCity("Kathmandu", undefined, true)).toEqual({ city: null, canPick: true });
    expect(resolveCity("Kathmandu", "Lalitpur", true)).toEqual({ city: null, canPick: true });
  });
});

describe("distance", () => {
  // Acceptance 3 (unit)
  it("is measured from the user when the browser shared a position", () => {
    const origin = originFor("Kathmandu", { lat: 27.7, lng: 85.3 });
    const [item] = list({ origin, places: [pick("n1", 0, { lat: 27.7, lng: 85.31 })] });
    expect(item.distanceFrom).toBe("you");
    expect(item.distanceKm).toBeCloseTo(distanceKm(origin, { lat: 27.7, lng: 85.31 }), 1);
    expect(formatDistance(item.distanceKm, item.distanceFrom)).toBe("1.0 km away");
  });

  it("falls back to the city centre, labelled so, when location is denied", () => {
    const [item] = list({ places: [pick("n1", 0, { lat: K.lat + 0.02, lng: K.lng })] });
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
  it("puts members' own picks after Authority's, with the member's words and their own credit", () => {
    const items = list({
      places: [
        stored("m-kathmandu-roof-cafe", { addedById: "u1", description: "Go at sunset." }),
        stored("n1", { isFeatured: true, featuredRank: 0 }),
        stored("n2"), // stored from OpenStreetMap, picked by no one
      ],
    });
    expect(items.map((i) => i.placeId)).toEqual(["n1", "m-kathmandu-roof-cafe"]);
    expect(items[1]).toMatchObject({ memberPick: true, authorityPick: false, memberNote: "Go at sunset.", attribution: { source: "Member" } });
    expect(isPlaceId("m-kathmandu-roof-cafe")).toBe(true);
  });

  const near = { lat: K.lat, lng: K.lng + 0.005 }; // ~0.5 km
  const mid = { lat: K.lat, lng: K.lng + 0.02 }; // ~2 km
  const far = { lat: K.lat, lng: K.lng + 0.08 }; // ~8 km

  it("shows only Authority picks, labelled, in admin order", () => {
    const items = list({ places: [stored("n1", near), pick("n2", 1, far), pick("n3", 0, { ...mid, authorityNote: "Best momo" })] });
    expect(items.map((i) => [i.placeId, i.authorityPick])).toEqual([
      ["n3", true],
      ["n2", true],
    ]);
    expect(items[0].authorityNote).toBe("Best momo");
    expect(items[0].attribution).toEqual(OSM_ATTRIBUTION);
  });

  it("can sort picks nearest first, and admin can include the other places", () => {
    const places = [pick("n1", 0, far), pick("n2", 1, near), stored("n3", mid)];
    expect(list({ places, filters: { ...none, sort: "distance" } }).map((i) => i.placeId)).toEqual(["n2", "n1"]);
    expect(list({ places, includeAll: true }).map((i) => i.placeId)).toEqual(["n1", "n2", "n3"]);
  });

  // Acceptance 6 (unit)
  it("leaves out hidden picks", () => {
    expect(list({ places: [pick("n1", 0), pick("n2", 1)], hiddenIds: new Set(["n2"]) }).map((i) => i.placeId)).toEqual(["n1"]);
  });

  // Acceptance 8 (unit)
  it("filters picks by category and distance", () => {
    const places = [pick("cafe-near", 0, near), pick("cafe-far", 1, far), pick("rest-near", 2, { ...near, category: "restaurant" })];
    const ids = (f: Partial<Filters>) => list({ places, filters: { ...none, ...f } }).map((i) => i.placeId);
    expect(ids({})).toEqual(["cafe-near", "cafe-far", "rest-near"]);
    expect(ids({ category: "restaurant" })).toEqual(["rest-near"]);
    expect(ids({ maxKm: 1 })).toEqual(["cafe-near", "rest-near"]);
    expect(ids({ category: "cafe", maxKm: 1 })).toEqual(["cafe-near"]);
  });

  it("only accepts offered filter values", () => {
    expect(parseFilters(gaas, { category: "restaurant", maxKm: "5", sort: "distance" })).toEqual({ category: "restaurant", maxKm: 5, sort: "distance" });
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
    expect(elementsQuery(["n1", "w2", "n3", "bad"])).toContain("node(id:1,3);way(id:2);");
  });

  it("every starter pick is a valid OpenStreetMap ID in a covered city and section", () => {
    for (const [key, ids] of Object.entries(starterPicks)) {
      const [city, section] = key.split("|");
      expect(cityCentres[city as keyof typeof cityCentres]).toBeDefined();
      expect(sectionByKey(section)).not.toBeNull();
      for (const id of ids) expect(isOsmId(id)).toBe(true);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe("Gaas and Kapas lists", () => {
  const cases = [
    // Gaas's old list (cafés and bakeries too) no longer feeds the app: its places were cleared
    // (scripts/clear-places.ts) and Gaas now has members' restaurants and fine dining only.
    { key: "kapas", list: kapasList as Record<string, ListEntry[]>, categories: ["premium", "suits", "unique"] },
  ];
  it.each(cases)("$key has valid IDs, its section's categories and no repeats in each city", ({ key, list, categories }) => {
    const keys = sectionByKey(key)!.categories.map((c) => c.key);
    expect(keys).toEqual(categories);
    expect(Object.keys(list).sort()).toEqual(Object.keys(cityCentres).sort());
    for (const [city, entries] of Object.entries(list)) {
      expect(entries.length).toBeGreaterThan(0);
      for (const e of entries) {
        expect(isPlaceId(e.id)).toBe(true);
        if (!isOsmId(e.id)) expect(String(e.id).startsWith(`a-${city.toLowerCase()}-`)).toBe(true);
        expect(keys).toContain(e.category);
      }
      expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    }
  });
});

describe("maps link", () => {
  const base = { name: "Test Cafe", address: "Lions Chowk, Bharatpur", city: "Chitwan", lat: null, lng: null };
  it("opens the exact map position when there is one", () => {
    expect(mapsUrl({ ...base, lat: 27.6874, lng: 84.4267 })).toBe("https://www.google.com/maps/search/?api=1&query=27.6874%2C84.4267");
  });
  it("falls back to the name and address, and is null with neither", () => {
    expect(mapsUrl(base)).toBe(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Test Cafe, Lions Chowk, Bharatpur, Chitwan, Nepal")}`);
    expect(mapsUrl({ ...base, address: null })).toBeNull();
  });
});

describe("attribution", () => {
  // Acceptance 4 (unit): every list item and detail carries the OpenStreetMap credit.
  it("is on every list item and on the detail", () => {
    for (const i of list({ places: [pick("n1", 0), pick("n2", 1)] })) expect(i.attribution.copyright).toBe("© OpenStreetMap contributors");
    const d = toPublicDetail(stored("n1"), "https://www.openstreetmap.org/node/1");
    expect(d.attribution.text).toBe("Source: OpenStreetMap");
  });
});
