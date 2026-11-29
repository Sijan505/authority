// Integration tests for the Google Places server routes: the real route handlers, service and
// Google client run; only Google (fetch), the session and the database are faked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cityCentres } from "@/config/places";
import { rawPlace } from "./fixtures";

const KEY = "TEST-KEY-must-never-leak-123";

type Row = { googlePlaceId: string; section: string; city: string; isFeatured: boolean; isHidden: boolean; featuredRank: number | null; authorityNote: string | null; lat: number | null; lng: number | null; createdAt: Date };
const state = vi.hoisted(() => ({ rows: [] as Row[], viewer: null as unknown, cookie: undefined as string | undefined }));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }) }));
vi.mock("@/lib/access", () => ({ getViewer: async () => state.viewer }));
vi.mock("@/lib/db", () => {
  const match = (r: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => (v && typeof v === "object" && "in" in v ? (v.in as unknown[]).includes(r[k as keyof Row]) : r[k as keyof Row] === v));
  return {
    db: {
      place: {
        findMany: async ({ where }: { where: Record<string, unknown> }) => state.rows.filter((r) => match(r, where)).sort((a, b) => (a.featuredRank ?? 0) - (b.featuredRank ?? 0)),
        count: async ({ where }: { where: Record<string, unknown> }) => state.rows.filter((r) => match(r, where)).length,
      },
    },
  };
});

const { GET: listGET } = await import("@/app/api/places/[section]/route");
const { GET: detailGET } = await import("@/app/api/places/[section]/[id]/route");

const row = (o: Partial<Row>): Row => ({ googlePlaceId: "", section: "GAAS", city: "Chitwan", isFeatured: false, isHidden: false, featuredRank: null, authorityNote: null, lat: null, lng: null, createdAt: new Date(0), ...o });
const viewerIn = (city: string | null) => ({ suspended: false, user: { id: "u1", city } });

let fetchMock: ReturnType<typeof vi.fn>;
const calls = () => fetchMock.mock.calls.map(([url, init]) => ({ url: String(url), init: init as RequestInit }));

function googleReturns(handler: (url: string, body: unknown) => unknown, status = 200) {
  fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    const body = init.body ? JSON.parse(String(init.body)) : null;
    return new Response(JSON.stringify(handler(String(url), body)), { status, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
}

const list = (section: string, qs = "") => listGET(new Request(`http://test/api/places/${section}${qs}`), { params: Promise.resolve({ section }) } as never);
const detail = (section: string, id: string) => detailGET(new Request(`http://test/api/places/${section}/${id}`), { params: Promise.resolve({ section, id }) } as never);

beforeEach(() => {
  process.env.GOOGLE_PLACES_API_KEY = KEY;
  state.rows = [];
  state.viewer = viewerIn("Chitwan");
  state.cookie = undefined;
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe("GET /api/places/[section]", () => {
  // Acceptance 2
  it("shows a Chitwan user Chitwan places in Gaas, Baas and Kapas", async () => {
    googleReturns(() => ({ places: [rawPlace("ChIJchitwan0001")] }));
    for (const section of ["gaas", "baas", "kapas"]) {
      const res = await list(section);
      const json = await res.json();
      expect(res.status).toBe(200);
      expect(json.city).toBe("Chitwan");
      expect(json.items[0].placeId).toBe("ChIJchitwan0001");
    }
    for (const c of calls()) {
      const body = JSON.parse(String(c.init.body));
      expect(body.locationRestriction.circle.center).toEqual({ latitude: cityCentres.Chitwan.lat, longitude: cityCentres.Chitwan.lng });
    }
    expect(calls()).toHaveLength(3);
  });

  // Acceptance 3
  it("gives each item a distance from the user, or from the city centre without location", async () => {
    googleReturns(() => ({ places: [rawPlace("ChIJchitwan0001")] }));
    let json = await (await list("gaas")).json();
    expect(json.distanceFrom).toBe("city-centre");
    expect(json.items[0].distanceFrom).toBe("city-centre");
    expect(typeof json.items[0].distanceKm).toBe("number");

    state.cookie = "27.600,84.500";
    json = await (await list("gaas")).json();
    expect(json.items[0].distanceFrom).toBe("you");
    expect(typeof json.items[0].distanceKm).toBe("number");
  });

  // Acceptance 4 and 5
  it("attributes every item to Google and never sends the API key to the client", async () => {
    googleReturns(() => ({ places: [rawPlace("ChIJchitwan0001"), rawPlace("ChIJchitwan0002")] }));
    const res = await list("gaas");
    const text = await res.clone().text();
    const json = await res.json();
    expect(json.attribution.text).toBe("Source: Google");
    for (const item of json.items) expect(item.attribution.text).toBe("Source: Google");
    expect(text).not.toContain(KEY);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    // The key goes to Google only in a request header, never in the URL.
    for (const c of calls()) {
      expect(c.url).not.toContain(KEY);
      expect((c.init.headers as Record<string, string>)["X-Goog-Api-Key"]).toBe(KEY);
    }
  });

  // Acceptance 6
  it("leaves out places an admin hid", async () => {
    state.rows = [row({ googlePlaceId: "ChIJhidden00001", section: "BAAS", city: "Pokhara", isHidden: true })];
    googleReturns(() => ({ places: [rawPlace("ChIJvisible0001"), rawPlace("ChIJhidden00001")] }));
    const json = await (await list("gaas")).json();
    expect(json.items.map((i: { placeId: string }) => i.placeId)).toEqual(["ChIJvisible0001"]);
  });

  // Acceptance 7
  it("puts a featured place first with the Authority pick label", async () => {
    state.rows = [row({ googlePlaceId: "ChIJpick0000001", isFeatured: true, featuredRank: 0, authorityNote: "Members love it" })];
    googleReturns((url) =>
      url.includes(":searchNearby")
        ? { places: [rawPlace("ChIJbest0000001", { rating: 5, userRatingCount: 999 })] }
        : rawPlace("ChIJpick0000001", { rating: 3.8 }),
    );
    const json = await (await list("gaas")).json();
    expect(json.items[0]).toMatchObject({ placeId: "ChIJpick0000001", authorityPick: true, authorityNote: "Members love it", attribution: { text: "Source: Google" } });
    expect(json.items[1]).toMatchObject({ placeId: "ChIJbest0000001", authorityPick: false });
  });

  // Acceptance 8
  it("applies the category, minimum rating and distance filters", async () => {
    googleReturns(() => ({
      places: [
        rawPlace("ChIJcafe0000001", { rating: 4.6 }),
        rawPlace("ChIJcafe0000002", { rating: 3.6 }),
        rawPlace("ChIJcafefar0001", { rating: 4.9, location: { latitude: 27.9, longitude: 84.9 } }),
      ],
    }));
    const json = await (await list("gaas", "?category=cafe&minRating=4&maxKm=10")).json();
    expect(json.items.map((i: { placeId: string }) => i.placeId)).toEqual(["ChIJcafe0000001"]);
    expect(JSON.parse(String(calls()[0].init.body)).includedTypes).toEqual(["cafe", "coffee_shop"]);
  });

  it("returns a friendly 503 when Google fails, without the key", async () => {
    googleReturns(() => ({ error: { status: "PERMISSION_DENIED", message: "API key not valid" } }), 403);
    const res = await list("gaas");
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(text).toMatch(/try again/);
    expect(text).not.toContain(KEY);
  });

  it("needs a signed-in user, and a covered city", async () => {
    state.viewer = null;
    expect((await list("gaas")).status).toBe(401);
    state.viewer = viewerIn("Other");
    expect((await list("gaas")).status).toBe(400);
  });
});

describe("GET /api/places/[section]/[id]", () => {
  const reviews = [
    { rating: 5, publishTime: "2026-10-01T10:00:00Z", text: { text: "Older" }, authorAttribution: { displayName: "Asha", uri: "https://www.google.com/maps/contrib/1" } },
    { rating: 4, publishTime: "2026-11-20T10:00:00Z", text: { text: "Newer" }, authorAttribution: { displayName: "Bikash", uri: "https://www.google.com/maps/contrib/2" } },
  ];

  // Acceptance 4
  it("attributes the place and every review to Google, newest review first", async () => {
    googleReturns(() => rawPlace("ChIJdetail00001", { reviews, formattedAddress: "Bharatpur", nationalPhoneNumber: "056-000000" }));
    const res = await detail("gaas", "ChIJdetail00001");
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.attribution.text).toBe("Source: Google");
    expect(json.mapsUri).toContain("maps.google.com");
    expect(json.reviews.map((r: { text: string }) => r.text)).toEqual(["Newer", "Older"]);
    for (const r of json.reviews) {
      expect(r.attribution.text).toBe("Source: Google");
      expect(r.authorName).toBeTruthy();
    }
    expect(JSON.stringify(json)).not.toContain(KEY);
  });

  // Acceptance 6
  it("404s for a hidden place without asking Google", async () => {
    state.rows = [row({ googlePlaceId: "ChIJhidden00001", isHidden: true })];
    googleReturns(() => rawPlace("ChIJhidden00001"));
    expect((await detail("gaas", "ChIJhidden00001")).status).toBe(404);
    expect(calls()).toHaveLength(0);
  });

  it("shows the Authority pick label and note when featured", async () => {
    state.rows = [row({ googlePlaceId: "ChIJpick0000001", isFeatured: true, featuredRank: 0, authorityNote: "Go at sunset" })];
    googleReturns(() => rawPlace("ChIJpick0000001"));
    const json = await (await detail("gaas", "ChIJpick0000001")).json();
    expect(json).toMatchObject({ authorityPick: true, authorityNote: "Go at sunset" });
  });

  it("rejects malformed IDs and returns 503 when Google is down", async () => {
    googleReturns(() => ({}));
    expect((await detail("gaas", "bad id!")).status).toBe(404);
    fetchMock = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    vi.stubGlobal("fetch", fetchMock);
    expect((await detail("gaas", "ChIJdetail00001")).status).toBe(503);
  });
});
