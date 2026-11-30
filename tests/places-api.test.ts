// Integration tests for the place routes and starter picks: the real route handlers, service,
// sync and parser run; only Overpass (fetch), the session, the database and Next's after()
// are faked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { starterPicks } from "@/config/curated";
import { element, stored } from "./fixtures";

type Row = ReturnType<typeof stored> & { section: string; city: string; isHidden: boolean; cachedAt: Date | null; createdAt: Date };
type Audit = { action: string; targetId: string; details?: unknown };
const state = vi.hoisted(() => ({ rows: [] as Row[], audits: [] as Audit[], viewer: null as unknown, cookie: undefined as string | undefined, later: [] as (() => Promise<void>)[] }));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }) }));
vi.mock("next/server", () => ({ after: (fn: () => Promise<void>) => state.later.push(fn) }));
vi.mock("@/lib/access", () => ({ getViewer: async () => state.viewer }));
vi.mock("@/lib/db", () => {
  const match = (r: Record<string, unknown>, where: Record<string, unknown> = {}) =>
    Object.entries(where).every(([k, v]) => {
      const val = r[k];
      if (v && typeof v === "object" && "in" in v) return (v.in as unknown[]).includes(val);
      if (v && typeof v === "object" && "lt" in v) return val instanceof Date && val < (v.lt as Date);
      return val === v;
    });
  const max = (xs: number[]) => (xs.length ? Math.max(...xs) : null);
  const place = {
    findMany: async ({ where }: { where?: Record<string, unknown> } = {}) => state.rows.filter((r) => match(r, where)),
    aggregate: async ({ where }: { where: Record<string, unknown> }) => {
      const rows = state.rows.filter((r) => match(r, where));
      const c = max(rows.map((r) => r.cachedAt?.getTime() ?? 0).filter(Boolean));
      return { _max: { cachedAt: c ? new Date(c) : null, featuredRank: max(rows.map((r) => r.featuredRank ?? -1).filter((x) => x >= 0)) } };
    },
    upsert: async ({ where, create, update }: { where: { osmId_section_city: { osmId: string; section: string; city: string } }; create: Row; update: Partial<Row> }) => {
      const k = where.osmId_section_city;
      const found = state.rows.find((r) => r.osmId === k.osmId && r.section === k.section && r.city === k.city);
      if (found) Object.assign(found, update);
      else state.rows.push({ ...stored(create.osmId), ...{ isHidden: false, createdAt: new Date() }, ...create });
    },
    deleteMany: async () => ({ count: 0 }),
  };
  const auditLog = {
    count: async ({ where }: { where: Record<string, unknown> }) => state.audits.filter((a) => match(a, where)).length,
    create: async ({ data }: { data: Audit }) => state.audits.push(data),
  };
  return { db: { place, auditLog } };
});

const { GET: listGET } = await import("@/app/api/places/[section]/route");
const { GET: detailGET } = await import("@/app/api/places/[section]/[id]/route");

const row = (osmId: string, o: Partial<Row> = {}): Row => ({ ...stored(osmId), section: "GAAS", city: "Chitwan", isHidden: false, cachedAt: new Date(), createdAt: new Date(0), ...o });
const pickRow = (osmId: string, rank: number, o: Partial<Row> = {}) => row(osmId, { isFeatured: true, featuredRank: rank, ...o });
const viewerIn = (city: string | null) => ({ suspended: false, user: { id: "u1", city } });
const list = (section: string, qs = "") => listGET(new Request(`http://test/api/places/${section}${qs}`), { params: Promise.resolve({ section }) } as never);
const detail = (section: string, id: string) => detailGET(new Request(`http://test/api/places/${section}/${id}`), { params: Promise.resolve({ section, id }) } as never);
const ids = async (section: string, qs = "") => (await (await list(section, qs)).json()).items.map((i: { placeId: string }) => i.placeId);
/** Marks the starter picks as already added, so a test only sees its own rows. */
const starterDone = () => (state.audits = ["GAAS", "BAAS", "KAPAS"].flatMap((s) => ["Chitwan", "Pokhara", "Kathmandu"].map((c) => ({ action: "place.starter", targetId: `${s}:${c}` }))));

let fetchMock: ReturnType<typeof vi.fn>;
function overpassReturns(elements: unknown[]) {
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ elements }), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
}

beforeEach(() => {
  state.rows = [];
  state.audits = [];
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
  it("shows a Chitwan user Chitwan picks in Gaas, Baas and Kapas", async () => {
    starterDone();
    state.rows = [pickRow("n1", 0, { section: "GAAS" }), pickRow("n2", 0, { section: "BAAS" }), pickRow("n3", 0, { section: "KAPAS" }), pickRow("n9", 0, { city: "Pokhara" })];
    expect(await ids("gaas")).toEqual(["n1"]);
    expect(await ids("baas")).toEqual(["n2"]);
    expect(await ids("kapas")).toEqual(["n3"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows only Authority picks, never the other stored places", async () => {
    starterDone();
    state.rows = [row("n1"), pickRow("n2", 0), row("n3")];
    expect(await ids("gaas")).toEqual(["n2"]);
  });

  it("adds the starter picks once, in the background, on the first visit", async () => {
    const starter = starterPicks["Chitwan|gaas"];
    overpassReturns(starter.map((id) => element(Number(id.slice(1)), { amenity: "restaurant" }, { type: id[0] === "w" ? "way" : "node" })));
    const first = await (await list("gaas")).json();
    expect(first).toMatchObject({ syncing: true, items: [] });
    expect(state.later).toHaveLength(1);
    await state.later[0]();
    expect(decodeURIComponent(String((fetchMock.mock.calls[0][1] as RequestInit).body))).toContain("node(id:");
    expect(await ids("gaas")).toEqual(starter);
    expect(state.audits.filter((a) => a.action === "place.starter")).toHaveLength(1);
    // Not added again on later visits (even if an admin removes them).
    state.later = [];
    state.rows = [];
    await list("gaas");
    expect(state.later).toHaveLength(0);
  });

  it("says there are no picks yet where the starter list is empty (Chitwan Kapas)", async () => {
    const json = await (await list("kapas")).json();
    expect(json).toMatchObject({ syncing: false, items: [] });
    expect(state.later).toHaveLength(0);
  });

  // Acceptance 3
  it("gives each pick a distance from the user, or from the city centre without location", async () => {
    starterDone();
    state.rows = [pickRow("n1", 0, { lat: 27.68, lng: 84.43 })];
    let json = await (await list("gaas")).json();
    expect(json.items[0]).toMatchObject({ distanceFrom: "city-centre" });
    expect(typeof json.items[0].distanceKm).toBe("number");
    state.cookie = "27.600,84.500";
    json = await (await list("gaas")).json();
    expect(json.items[0].distanceFrom).toBe("you");
  });

  // Acceptance 4
  it("credits OpenStreetMap on the response and every item", async () => {
    starterDone();
    state.rows = [pickRow("n1", 0), pickRow("n2", 1)];
    const json = await (await list("gaas")).json();
    expect(json.attribution.copyright).toBe("© OpenStreetMap contributors");
    for (const item of json.items) expect(item.attribution.text).toBe("Source: OpenStreetMap");
  });

  // Acceptance 6
  it("leaves out places an admin hid anywhere", async () => {
    starterDone();
    state.rows = [pickRow("n1", 0), pickRow("n2", 1), row("n2", { section: "BAAS", city: "Pokhara", isHidden: true })];
    expect(await ids("gaas")).toEqual(["n1"]);
  });

  // Acceptance 7
  it("lists picks in admin order with the Authority pick label", async () => {
    starterDone();
    state.rows = [pickRow("n1", 1, { lat: 27.6834, lng: 84.4334 }), pickRow("n2", 0, { lat: 27.8, lng: 84.6, authorityNote: "Members love it" })];
    const json = await (await list("gaas")).json();
    expect(json.items[0]).toMatchObject({ placeId: "n2", authorityPick: true, authorityNote: "Members love it" });
    expect(json.items[1]).toMatchObject({ placeId: "n1", authorityPick: true });
    expect(await ids("gaas", "?sort=distance")).toEqual(["n1", "n2"]);
  });

  // Acceptance 8
  it("applies the category and distance filters", async () => {
    starterDone();
    state.rows = [pickRow("n1", 0, { lat: 27.684, lng: 84.434 }), pickRow("n2", 1, { lat: 27.684, lng: 84.434, category: "restaurant" }), pickRow("n3", 2, { lat: 27.9, lng: 84.9 })];
    expect(await ids("gaas", "?category=cafe")).toEqual(["n1", "n3"]);
    expect(await ids("gaas", "?maxKm=1")).toEqual(["n1", "n2"]);
    expect(await ids("gaas", "?category=cafe&maxKm=1")).toEqual(["n1"]);
  });

  it("needs a signed-in user, and a covered city", async () => {
    state.viewer = null;
    expect((await list("gaas")).status).toBe(401);
    state.viewer = viewerIn("Other");
    expect((await list("gaas")).status).toBe(400);
  });
});

describe("GET /api/places/[section]/[id]", () => {
  it("returns a pick's details with the OpenStreetMap credit and link", async () => {
    state.rows = [pickRow("n7", 0, { address: "Main Road", phone: "056-000000", openingHours: "Mo-Su 08:00-22:00", website: "https://example.com/", authorityNote: "Go at sunset" })];
    const json = await (await detail("gaas", "n7")).json();
    expect(json).toMatchObject({ placeId: "n7", address: "Main Road", authorityPick: true, authorityNote: "Go at sunset", osmUrl: "https://www.openstreetmap.org/node/7", attribution: { text: "Source: OpenStreetMap" } });
  });

  // Acceptance 6
  it("404s for a hidden pick, a place that isn't a pick, another section, or a bad ID", async () => {
    state.rows = [pickRow("n1", 0, { isHidden: true }), row("n2"), pickRow("n3", 0, { section: "BAAS" })];
    expect((await detail("gaas", "n1")).status).toBe(404);
    expect((await detail("gaas", "n2")).status).toBe(404);
    expect((await detail("gaas", "n3")).status).toBe(404);
    expect((await detail("gaas", "x1")).status).toBe(404);
  });
});
