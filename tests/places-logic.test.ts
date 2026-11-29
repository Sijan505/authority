import { describe, expect, it } from "vitest";
import { cityCentres, sectionByKey } from "@/config/places";
import {
  GOOGLE_ATTRIBUTION,
  type Filters,
  buildList,
  distanceKm,
  formatDistance,
  nearbyRequest,
  originFor,
  parseFilters,
  parseLocationCookie,
  resolveCity,
  toPublicDetail,
} from "@/lib/places/logic";
import { place } from "./fixtures";

const gaas = sectionByKey("gaas")!;
const none: Filters = { category: null, minRating: null, maxKm: null, sort: "rating" };
const centre = originFor("Kathmandu", null);
const list = (o: Partial<Parameters<typeof buildList>[0]> = {}) =>
  buildList({ section: gaas, results: [], featured: [], hiddenIds: new Set(), filters: none, origin: centre, ...o });

describe("city", () => {
  // Acceptance 2 (unit): a Chitwan user gets Chitwan, and every section searches around Chitwan.
  it("uses the city chosen at onboarding and ignores ?city= for them", () => {
    expect(resolveCity("Chitwan", "Pokhara")).toEqual({ city: "Chitwan", canPick: false });
    for (const key of ["gaas", "baas", "kapas"]) {
      const req = nearbyRequest(sectionByKey(key)!, "Chitwan", null);
      expect(req.locationRestriction.circle.center).toEqual({ latitude: cityCentres.Chitwan.lat, longitude: cityCentres.Chitwan.lng });
    }
  });

  it("lets 'Other' or no city pick a covered city", () => {
    expect(resolveCity("Other", undefined)).toEqual({ city: null, canPick: true });
    expect(resolveCity(null, "Pokhara")).toEqual({ city: "Pokhara", canPick: true });
    expect(resolveCity("Other", "Lalitpur")).toEqual({ city: null, canPick: true });
  });

  it("narrows the Google types to the chosen category", () => {
    expect(nearbyRequest(gaas, "Kathmandu", "cafe").includedTypes).toEqual(["cafe", "coffee_shop"]);
    expect(nearbyRequest(gaas, "Kathmandu", null).includedTypes).toEqual(["cafe", "coffee_shop", "restaurant", "bar", "pub"]);
  });
});

describe("distance", () => {
  // Acceptance 3 (unit)
  it("is measured from the user when the browser shared a position", () => {
    const origin = originFor("Kathmandu", { lat: 27.7, lng: 85.3 });
    const [item] = list({ origin, results: [place("a", { location: { lat: 27.7, lng: 85.31 } })] });
    expect(item.distanceFrom).toBe("you");
    expect(item.distanceKm).toBeCloseTo(distanceKm(origin, { lat: 27.7, lng: 85.31 }), 1);
    expect(formatDistance(item.distanceKm, item.distanceFrom)).toBe("1.0 km away");
  });

  it("falls back to the city centre, labelled so, when location is denied", () => {
    const [item] = list({ results: [place("a", { location: { lat: cityCentres.Kathmandu.lat + 0.02, lng: cityCentres.Kathmandu.lng } })] });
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
  it("sorts by rating (highest first), then by review count", () => {
    const items = list({ results: [place("low", { rating: 3.9 }), place("few", { rating: 4.6, reviewCount: 10 }), place("many", { rating: 4.6, reviewCount: 900 })] });
    expect(items.map((i) => i.placeId)).toEqual(["many", "few", "low"]);
  });

  // Acceptance 6 (unit)
  it("leaves out hidden and permanently closed places, picks included", () => {
    const items = list({
      results: [place("ok"), place("hidden"), place("closed", { businessStatus: "CLOSED_PERMANENTLY" })],
      featured: [{ row: { googlePlaceId: "hiddenpick", featuredRank: 0, authorityNote: null, lat: null, lng: null }, place: place("hiddenpick") }],
      hiddenIds: new Set(["hidden", "hiddenpick"]),
    });
    expect(items.map((i) => i.placeId)).toEqual(["ok"]);
  });

  // Acceptance 7 (unit)
  it("puts Authority picks first, in admin order, labelled, even when rated lower", () => {
    const items = list({
      results: [place("top", { rating: 4.9 }), place("pick2", { rating: 3.1 })],
      featured: [
        { row: { googlePlaceId: "pick2", featuredRank: 1, authorityNote: null, lat: null, lng: null }, place: place("pick2", { rating: 3.1 }) },
        { row: { googlePlaceId: "pick1", featuredRank: 0, authorityNote: "Best momo", lat: null, lng: null }, place: place("pick1", { rating: 3.5 }) },
      ],
    });
    expect(items.map((i) => [i.placeId, i.authorityPick])).toEqual([
      ["pick1", true],
      ["pick2", true],
      ["top", false],
    ]);
    expect(items[0].authorityNote).toBe("Best momo");
    // A pick's rating still carries the Google attribution.
    expect(items[0].attribution).toEqual(GOOGLE_ATTRIBUTION);
  });

  // Acceptance 8 (unit)
  it("filters by category, minimum rating and distance", () => {
    const near = { lat: cityCentres.Kathmandu.lat, lng: cityCentres.Kathmandu.lng + 0.005 }; // ~0.5 km
    const far = { lat: cityCentres.Kathmandu.lat, lng: cityCentres.Kathmandu.lng + 0.08 }; // ~8 km
    const results = [
      place("cafe-near", { location: near, rating: 4.5 }),
      place("cafe-far", { location: far, rating: 4.7 }),
      place("rest-near", { primaryType: "restaurant", types: ["restaurant"], location: near, rating: 4.8 }),
      place("cafe-low", { location: near, rating: 3.2 }),
    ];
    const ids = (f: Partial<Filters>) => list({ results, filters: { ...none, ...f } }).map((i) => i.placeId);
    expect(ids({})).toEqual(["rest-near", "cafe-far", "cafe-near", "cafe-low"]);
    expect(ids({ category: "restaurant" })).toEqual(["rest-near"]);
    expect(ids({ category: "cafe" })).toEqual(["cafe-far", "cafe-near", "cafe-low"]);
    expect(ids({ minRating: 4.5 })).toEqual(["rest-near", "cafe-far", "cafe-near"]);
    expect(ids({ maxKm: 1 })).toEqual(["rest-near", "cafe-near", "cafe-low"]);
    expect(ids({ category: "cafe", minRating: 4, maxKm: 1 })).toEqual(["cafe-near"]);
    expect(ids({ sort: "distance" })[0]).not.toBe("cafe-far");
  });

  it("applies filters to Authority picks too", () => {
    const items = list({
      results: [],
      featured: [{ row: { googlePlaceId: "p", featuredRank: 0, authorityNote: null, lat: null, lng: null }, place: place("p", { rating: 3 }) }],
      filters: { ...none, minRating: 4 },
    });
    expect(items).toEqual([]);
  });

  it("only accepts offered filter values", () => {
    expect(parseFilters(gaas, { category: "cafe", minRating: "4", maxKm: "5", sort: "distance" })).toEqual({ category: "cafe", minRating: 4, maxKm: 5, sort: "distance" });
    expect(parseFilters(gaas, { category: "hotel", minRating: "2", maxKm: "7", sort: "x" })).toEqual(none);
  });
});

describe("attribution", () => {
  // Acceptance 4 (unit): every list item, detail and review carries "Source: Google".
  it("is on every list item", () => {
    for (const i of list({ results: [place("a"), place("b")] })) expect(i.attribution.text).toBe("Source: Google");
  });

  it("is on the detail and on every review", () => {
    const d = toPublicDetail(
      {
        ...place("a"),
        address: "Somewhere",
        phone: null,
        website: null,
        openNow: null,
        hours: [],
        reviews: [1, 2, 3].map((n) => ({ authorName: `A${n}`, authorUri: null, authorPhotoUri: null, rating: n, publishTime: null, relativeTime: null, text: "t", reviewUri: null })),
      },
      null,
    );
    expect(d.attribution.text).toBe("Source: Google");
    expect(d.reviews).toHaveLength(3);
    for (const r of d.reviews) expect(r.attribution.text).toBe("Source: Google");
    expect(d.mapsUri).toMatch(/^https:\/\/maps\.google\.com/);
  });
});
