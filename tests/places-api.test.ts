// Integration tests for the place routes and the OpenStreetMap sync: the real route handlers,
// service, sync and parser run; only Overpass (fetch), the session, the database and
// Next's after() are faked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cityCentres } from "@/config/places";
import { element, stored } from "./fixtures";

type Row = ReturnType<typeof stored> & { section: string; city: string; isHidden: boolean; cachedAt: Date | null; createdAt: Date };
const state = vi.hoisted(() => ({ rows: [] as Row[], viewer: null as unknown, cookie: undefined as string | undefined, later: [] as (() => Promise<void>)[] }));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }) }));
vi.mock("next/server", () => ({ after: (fn: () => Promise<void>) => state.later.push(fn) }));
vi.mock("@/lib/access", () => ({ getViewer: async () => state.viewer }));
vi.mock("@/lib/db", () => {
  const match = (r: Row, where: Record<string, unknown> = {}) =>
    Object.entries(where).every(([k, v]) => {
      const val = r[k as keyof Row];
      if (v && typeof v === "object" && "in" in v) return (v.in as unknown[]).includes(val);
      if (v && typeof v === "object" && "lt" in v) return val instanceof Date && val < (v.lt as Date);
      return val === v;
    });
  const place = {
    findMany: async ({ where }: { where?: Record<string, unknown> } = {}) => state.rows.filter((r) => match(r, where)),
    aggregate: async ({ where }: { where: Record<string, unknown> }) => {
      const dates = state.rows.filter((r) => match(r, where)).map((r) => r.cachedAt?.getTime() ?? 0);
      const max = dates.length ? Math.max(...dates) : 0;
      return { _max: { cachedAt: max ? new Date(max) : null } };
    },
    upsert: async ({ where, create, update }: { where: { osmId_section_city: { osmId: string; section: string; city: string } }; create: Row; update: Partial<Row> }) => {
      const k = where.osmId_section_city;
      const found = state.rows.find((r) => r.osmId === k.osmId && r.section === k.section && r.city === k.city);
      if (found) Object.assign(found, update);
      else state.rows.push({ ...stored(create.osmId), ...{ isHidden: false, createdAt: new Date() }, ...create });
    },
    deleteMany: async ({ where }: { where: Record<string, unknown> }) => {
      const before = state.rows.length;
      state.rows = state.rows.filter((r) => !match(r, where));
      return { count: before - state.rows.length };
    },
  };
  return { db: { place } };
});

const { GET: listGET } = await import("@/app/api/places/[section]/route");
const { GET: detailGET } = await import("@/app/api/places/[section]/[id]/route");

const row = (osmId: string, o: Partial<Row> = {}): Row => ({ ...stored(osmId), section: "GAAS", city: "Chitwan", isHidden: false, cachedAt: new Date(), createdAt: new Date(0), ...o });
const viewerIn = (city: string | null) => ({ suspended: false, user: { id: "u1", city } });
const list = (section: string, qs = "") => listGET(new Request(`http://test/api/places/${section}${qs}`), { params: Promise.resolve({ section }) } as never);
const detail = (section: string, id: string) => detailGET(new Request(`http://test/api/places/${section}/${id}`), { params: Promise.resolve({ section, id }) } as never);

let fetchMock: ReturnType<typeof vi.fn>;
function overpassReturns(elements: unknown[]) {
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ elements }), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
}

beforeEach(() => {
  state.rows = [];
  state.later = [];
  state.viewer = viewerIn("Chitwan");
  state.cookie = undefined;
  overpassReturns([]);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe("GET /api/places/[section]", () => {
  // Acceptance 2
  it("shows a Chitwan user Chitwan places in Gaas, Baas and Kapas", async () => {
    state.rows = [row("n1", { section: "GAAS" }), row("n2", { section: "BAAS" }), row("n3", { section: "KAPAS" }), row("n9", { section: "GAAS", city: "Pokhara" })];
    for (const [section, id] of [
      ["gaas", "n1"],
      ["baas", "n2"],
      ["kapas", "n3"],
    ]) {
      const json = await (await list(section)).json();
      expect(json.city).toBe("Chitwan");
      expect(json.items.map((i: { placeId: string }) => i.placeId)).toEqual([id]);
    }
    // Page views read the database only; nothing is fetched from OpenStreetMap.
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("syncs an empty city from OpenStreetMap in the background, around that city", async () => {
    overpassReturns([element(1, { amenity: "cafe" }), element(2, { amenity: "restaurant" }), element(3, { shop: "bakery" })]);
    const json = await (await list("gaas")).json();
    expect(json).toMatchObject({ syncing: true, items: [] });
    expect(state.later).toHaveLength(1);
    await state.later[0]();
    const body = decodeURIComponent(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(body).toContain(`around:${cityCentres.Chitwan.radiusMeters},${cityCentres.Chitwan.lat},${cityCentres.Chitwan.lng}`);
    // The bakery matches no Gaas category, so only two are stored.
    expect(state.rows.map((r) => [r.osmId, r.section, r.city, r.category])).toEqual([
      ["n1", "GAAS", "Chitwan", "cafe"],
      ["n2", "GAAS", "Chitwan", "restaurant"],
    ]);
    const after = await (await list("gaas")).json();
    expect(after.syncing).toBe(false);
    expect(after.items).toHaveLength(2);
  });

  // Acceptance 3
  it("gives each item a distance from the user, or from the city centre without location", async () => {
    state.rows = [row("n1", { lat: 27.68, lng: 84.43 })];
    let json = await (await list("gaas")).json();
    expect(json.items[0]).toMatchObject({ distanceFrom: "city-centre" });
    expect(typeof json.items[0].distanceKm).toBe("number");
    state.cookie = "27.600,84.500";
    json = await (await list("gaas")).json();
    expect(json.items[0].distanceFrom).toBe("you");
  });

  // Acceptance 4
  it("credits OpenStreetMap on the response and every item", async () => {
    state.rows = [row("n1"), row("n2")];
    const json = await (await list("gaas")).json();
    expect(json.attribution.copyright).toBe("© OpenStreetMap contributors");
    for (const item of json.items) expect(item.attribution.text).toBe("Source: OpenStreetMap");
  });

  // Acceptance 6
  it("leaves out places an admin hid anywhere", async () => {
    state.rows = [row("n1"), row("n2"), row("n2", { section: "BAAS", city: "Pokhara", isHidden: true })];
    const json = await (await list("gaas")).json();
    expect(json.items.map((i: { placeId: string }) => i.placeId)).toEqual(["n1"]);
  });

  // Acceptance 7
  it("puts a featured place first with the Authority pick label", async () => {
    state.rows = [row("n1", { lat: 27.6834, lng: 84.4334 }), row("n2", { lat: 27.8, lng: 84.6, isFeatured: true, featuredRank: 0, authorityNote: "Members love it" })];
    const json = await (await list("gaas")).json();
    expect(json.items[0]).toMatchObject({ placeId: "n2", authorityPick: true, authorityNote: "Members love it" });
    expect(json.items[1]).toMatchObject({ placeId: "n1", authorityPick: false });
  });

  // Acceptance 8
  it("applies the category and distance filters", async () => {
    state.rows = [row("n1", { lat: 27.684, lng: 84.434 }), row("n2", { lat: 27.684, lng: 84.434, category: "restaurant" }), row("n3", { lat: 27.9, lng: 84.9 })];
    const ids = async (qs: string) => (await (await list("gaas", qs)).json()).items.map((i: { placeId: string }) => i.placeId);
    expect(await ids("?category=cafe")).toEqual(["n1", "n3"]);
    expect(await ids("?maxKm=1")).toEqual(["n1", "n2"]);
    expect(await ids("?category=cafe&maxKm=1")).toEqual(["n1"]);
  });

  it("needs a signed-in user, and a covered city", async () => {
    state.viewer = null;
    expect((await list("gaas")).status).toBe(401);
    state.viewer = viewerIn("Other");
    expect((await list("gaas")).status).toBe(400);
  });
});

describe("GET /api/places/[section]/[id]", () => {
  it("returns details with the OpenStreetMap credit and link", async () => {
    state.rows = [row("n7", { address: "Main Road", phone: "056-000000", openingHours: "Mo-Su 08:00-22:00", website: "https://example.com/" })];
    const json = await (await detail("gaas", "n7")).json();
    expect(json).toMatchObject({ placeId: "n7", address: "Main Road", osmUrl: "https://www.openstreetmap.org/node/7", attribution: { text: "Source: OpenStreetMap" } });
  });

  // Acceptance 6
  it("404s for a hidden place, a place outside the section, or a bad ID", async () => {
    state.rows = [row("n1", { isHidden: true }), row("n2", { section: "BAAS" })];
    expect((await detail("gaas", "n1")).status).toBe(404);
    expect((await detail("gaas", "n2")).status).toBe(404);
    expect((await detail("gaas", "x1")).status).toBe(404);
  });

  it("shows the Authority pick label and note when featured", async () => {
    state.rows = [row("n3", { isFeatured: true, featuredRank: 0, authorityNote: "Go at sunset" })];
    expect(await (await detail("gaas", "n3")).json()).toMatchObject({ authorityPick: true, authorityNote: "Go at sunset" });
  });
});
