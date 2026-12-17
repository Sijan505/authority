/**
 * Members' places, end to end against the LOCAL development database (.env → localhost). The real
 * server actions, rules and photo processing (sharp) run; the Blob store is an in-memory stand-in,
 * and the session, revalidation and background jobs are stand-ins too. Skipped without a local DB.
 *
 * Covers: a submitted place stays hidden until an admin approves it, then shows on the list with
 * its photos and highlights; photos are resized and lose their EXIF/GPS; a same-name place in the
 * same area is shown back for confirmation; 5 a day; validation; rejection with a reason; removal
 * is a soft delete; the member and admins are notified. Then scripts/clear-places.ts: the backup
 * file exists before anything is cleared, and --restore brings the rows back.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

process.loadEnvFile?.(".env");
const LOCAL = /@localhost[:/]/.test(process.env.DATABASE_URL ?? "");

// ---- Stand-ins ----
const store = new Map<string, Buffer>();
vi.mock("@vercel/blob", () => ({
  get: async (path: string) => {
    const data = store.get(path);
    return data ? { statusCode: 200, stream: new Response(new Uint8Array(data)).body } : null;
  },
  put: async (path: string, data: Buffer) => {
    const pathname = path.replace(/\.jpg$/, `-${Math.random().toString(36).slice(2, 8)}.jpg`);
    store.set(pathname, Buffer.from(data));
    return { pathname, url: `https://blob.test/${pathname}` };
  },
  del: async (paths: string | string[]) => {
    for (const p of [paths].flat()) store.delete(p);
  },
}));
let signedIn = "";
vi.mock("next-auth", () => ({ getServerSession: async () => (signedIn ? { user: { id: signedIn } } : null) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => true, clientIp: async () => "test" }));
vi.mock("next/navigation", async (orig) => ({
  ...(await orig<typeof import("next/navigation")>()),
  redirect: (url: string) => {
    throw Object.assign(new Error(`REDIRECT ${url}`), { redirectTo: url });
  },
}));

const TAG = `ptest${Date.now()}`;
const DAY = 86_400_000;
const WHY = "Hand-pulled noodles and a quiet courtyard: the best thukpa in the valley, worth the walk.";

/** A 2400×1800 JPEG carrying a GPS location in its EXIF, as a phone camera would make. */
async function phonePhoto() {
  return sharp({ create: { width: 2400, height: 1800, channels: 3, background: { r: 180, g: 120, b: 60 } } })
    .jpeg()
    .withExif({ IFD0: { Make: "TestPhone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "27/1 42/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "85/1 19/1 0/1" } })
    .toBuffer();
}

describe.skipIf(!LOCAL)("Members' places (local database)", async () => {
  const { db } = await import("@/lib/db");
  const actions = await import("@/app/actions/places");
  const { listPublished, findDuplicates } = await import("@/lib/places/submissions");
  const { placeDetail } = await import("@/lib/places/service");
  const { getViewer } = await import("@/lib/access");
  const { sectionByKey } = await import("@/config/places");
  const gaas = sectionByKey("gaas")!;

  const ids: Record<string, string> = {};
  let field = "";
  let uploadN = 0;

  async function person(key: string, role: "MEMBER" | "ADMIN" = "MEMBER") {
    const u = await db.user.create({
      data: { email: `${key}-${TAG}@member.invalid`, name: `${key === "asha" ? "Asha Rai" : key} ${TAG}`, username: `${key}${TAG}`, role, fieldId: role === "ADMIN" ? null : field, onboardedAt: new Date(Date.now() - 30 * DAY), joinedAt: new Date(Date.now() - 20 * DAY) },
    });
    if (role === "MEMBER")
      await db.subscription.create({ data: { userId: u.id, package: "PRO", status: "ACTIVE", billingCycle: "YEARLY", startsAt: new Date(Date.now() - 20 * DAY), expiresAt: new Date(Date.now() + 300 * DAY) } });
    ids[key] = u.id;
  }

  /** What the phone does: puts a photo in the member's uploads folder. */
  async function uploaded(userId: string) {
    const path = `place-uploads/${userId}/photo-${++uploadN}.jpg`;
    store.set(path, await phonePhoto());
    return path;
  }

  async function form(userId: string, o: Record<string, string | string[]> = {}) {
    const f = new FormData();
    const v: Record<string, string | string[]> = { section: "gaas", name: `Thukpa House ${TAG}`, category: "restaurant", area: "Jhamsikhel, Lalitpur", highlight: ["Thukpa", "Courtyard"], why: WHY, phone: "", hours: "11am–9pm", ...o };
    for (const [k, val] of Object.entries(v)) for (const x of [val].flat()) f.append(k, x);
    if (!("upload" in o)) for (let i = 0; i < 2; i++) f.append("upload", await uploaded(userId));
    return f;
  }

  async function submit(userId: string, o: Record<string, string | string[]> = {}) {
    signedIn = userId;
    try {
      return { state: await actions.submitPlace({}, await form(userId, o)), redirected: null as string | null };
    } catch (err) {
      const to = (err as { redirectTo?: string }).redirectTo;
      if (!to) throw err;
      return { state: null, redirected: to };
    }
  }
  const asViewer = async (id: string) => {
    signedIn = id;
    return (await getViewer())!;
  };
  const fd = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };

  beforeAll(async () => {
    field = (await db.field.create({ data: { slug: TAG, name: "Test field", position: 999 } })).id;
    await person("asha");
    await person("bimal");
    await person("admin", "ADMIN");
  });

  afterAll(async () => {
    const users = Object.values(ids);
    await db.place.deleteMany({ where: { addedById: { in: users } } });
    await db.notification.deleteMany({ where: { OR: [{ userId: { in: users } }, { actorId: { in: users } }] } });
    await db.auditLog.deleteMany({ where: { actorId: { in: users } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.field.deleteMany({ where: { id: field } });
  });

  let placeId = "";
  let osmId = "";

  it("a member's place is saved as pending, with their name as Added by, and hidden from the list", async () => {
    const r = await submit(ids.asha);
    expect(r.redirected).toBe("/app/places/mine?added=1");
    const p = await db.place.findFirstOrThrow({ where: { addedById: ids.asha }, include: { photos: true } });
    placeId = p.id;
    osmId = p.osmId;
    expect(p).toMatchObject({ status: "pending", addedByName: `Asha Rai ${TAG}`, highlights: ["Thukpa", "Courtyard"], category: "restaurant", address: "Jhamsikhel, Lalitpur", openingHours: "11am–9pm" });
    expect(p.photos).toHaveLength(2);
    // Hidden: not on the list, and its page 404s for other members (but not for its author or admins).
    expect((await listPublished(gaas)).map((x) => x.id)).not.toContain(placeId);
    expect(await placeDetail(osmId, gaas, await asViewer(ids.bimal))).toBeNull();
    expect((await placeDetail(osmId, gaas, await asViewer(ids.asha)))?.status).toBe("pending");
    expect((await placeDetail(osmId, gaas, await asViewer(ids.admin)))?.status).toBe("pending");
  });

  it("stores photos resized to 1600 px with no EXIF (no GPS location), and removes the uploads", async () => {
    const photos = await db.placePhoto.findMany({ where: { placeId }, orderBy: { position: "asc" } });
    for (const ph of photos) {
      const bytes = store.get(ph.blobPath!)!;
      const meta = await sharp(bytes).metadata();
      expect(Math.max(meta.width!, meta.height!)).toBe(1600);
      expect(meta.exif).toBeUndefined();
      expect(ph).toMatchObject({ width: 1600, height: 1200 });
    }
    expect([...store.keys()].filter((k) => k.startsWith(`place-uploads/${ids.asha}/`))).toEqual([]);
  });

  it("tells every admin there's a new place to review", async () => {
    const n = await db.notification.findFirstOrThrow({ where: { userId: ids.admin, type: "place.new" } });
    expect(n.link).toBe("/admin/places");
    expect(n.text).toContain(`Thukpa House ${TAG}`);
  });

  it("shows a same-name place in the same area back to the member, and saves only once they confirm", async () => {
    const before = await db.place.count({ where: { addedById: ids.bimal } });
    const r = await submit(ids.bimal, { name: `thukpa house ${TAG}!`, area: "Jhamsikhel" });
    expect(r.redirected).toBeNull();
    expect(r.state?.duplicates).toEqual([{ name: `Thukpa House ${TAG}`, area: "Jhamsikhel, Lalitpur", status: "Pending", href: null }]);
    expect(await db.place.count({ where: { addedById: ids.bimal } })).toBe(before);
    // Another area is a different place.
    expect(await findDuplicates("GAAS", `Thukpa House ${TAG}`, "Pokhara")).toEqual([]);
    // "It's a different place, submit anyway."
    const again = await submit(ids.bimal, { name: `thukpa house ${TAG}!`, area: "Jhamsikhel", confirmDifferent: "1" });
    expect(again.redirected).toBe("/app/places/mine?added=1");
    expect(await db.place.count({ where: { addedById: ids.bimal } })).toBe(before + 1);
  });

  it("refuses bad forms: short why, too many highlights, no photos, someone else's upload, a café", async () => {
    const msg = async (o: Record<string, string | string[]>) => (await submit(ids.asha, o)).state?.errors;
    expect(await msg({ why: "Nice place." })).toHaveProperty("why");
    expect(await msg({ highlight: ["a", "b", "c", "d"] })).toHaveProperty("highlights");
    expect(await msg({ highlight: ["x".repeat(25)] })).toHaveProperty("highlights");
    expect(await msg({ upload: [] })).toHaveProperty("photos");
    expect(await msg({ upload: [await uploaded(ids.bimal)] })).toHaveProperty("photos");
    expect(await msg({ category: "cafe" })).toHaveProperty("category");
    expect(await msg({ name: "X" })).toHaveProperty("name");
  });

  it("allows 5 places a day per member", async () => {
    for (let i = 2; i <= 5; i++) expect((await submit(ids.asha, { name: `Place ${i} ${TAG}` })).redirected).not.toBeNull();
    const sixth = await submit(ids.asha, { name: `Place 6 ${TAG}` });
    expect(sixth.state?.message).toMatch(/up to 5 places a day/);
  });

  it("an admin approves: the place shows on the list with its photos and highlights, and the member is told", async () => {
    signedIn = ids.bimal;
    expect((await actions.approvePlace({}, fd({ id: placeId }))).ok).toBeFalsy(); // members can't
    signedIn = ids.admin;
    expect((await actions.approvePlace({}, fd({ id: placeId }))).ok).toBe(true);
    const list = await listPublished(gaas);
    const shown = list.find((x) => x.id === placeId)!;
    expect(shown).toMatchObject({ name: `Thukpa House ${TAG}`, area: "Jhamsikhel, Lalitpur", highlights: ["Thukpa", "Courtyard"], addedBy: `Asha Rai ${TAG}` });
    expect(shown.cover).toMatch(/^\/api\/place-photo\//);
    expect(list[0].id).toBe(placeId); // newest first
    expect(await placeDetail(osmId, gaas, await asViewer(ids.bimal))).not.toBeNull();
    const n = await db.notification.findFirstOrThrow({ where: { userId: ids.asha, type: "place.approved" } });
    expect(n).toMatchObject({ text: `AUTHORITY team approved Thukpa House ${TAG}. It's now on Gaas.`, link: `/app/places/gaas/${osmId}` });
    // Only restaurants in the Restaurant filter.
    expect((await listPublished(gaas, "fine-dining")).map((x) => x.id)).not.toContain(placeId);
  });

  it("an admin can edit, reject with a reason, and remove (a soft delete)", async () => {
    signedIn = ids.admin;
    const other = await db.place.findFirstOrThrow({ where: { addedById: ids.asha, name: `Place 2 ${TAG}` } });
    const edit = fd({ id: other.id, name: `Place Two ${TAG}`, category: "fine-dining", area: "Thamel", why: WHY, phone: "", hours: "" });
    edit.append("highlight", "Tasting menu");
    expect((await actions.editPlace({}, edit)).ok).toBe(true);
    expect(await db.place.findUniqueOrThrow({ where: { id: other.id } })).toMatchObject({ name: `Place Two ${TAG}`, category: "fine-dining", typeLabel: "Fine dining", highlights: ["Tasting menu"] });

    expect((await actions.rejectPlace({}, fd({ id: other.id, reason: "" }))).ok).toBeFalsy();
    expect((await actions.rejectPlace({}, fd({ id: other.id, reason: "The photos don't show the place." }))).ok).toBe(true);
    expect(await db.place.findUniqueOrThrow({ where: { id: other.id } })).toMatchObject({ status: "rejected", rejectReason: "The photos don't show the place." });
    expect(await db.notification.count({ where: { userId: ids.asha, type: "place.rejected" } })).toBe(1);

    expect((await actions.removePlace({}, fd({ id: placeId }))).ok).toBe(true);
    const removed = await db.place.findUniqueOrThrow({ where: { id: placeId } });
    expect(removed.deletedAt).not.toBeNull(); // still there, restorable
    expect((await listPublished(gaas)).map((x) => x.id)).not.toContain(placeId);
  });

  it("clearing the seeded places writes and checks a backup first, soft-deletes, and can be restored", async () => {
    // Seeded places as they were: a café, a Kapas store, a restaurant and an Authority pick.
    const seeded = await Promise.all(
      [
        { osmId: `n9${uploadN}1`, section: "GAAS" as const, category: "cafe", isFeatured: true },
        { osmId: `n9${uploadN}2`, section: "KAPAS" as const, category: "premium", isFeatured: false },
        { osmId: `n9${uploadN}3`, section: "GAAS" as const, category: "restaurant", isFeatured: true },
        { osmId: `n9${uploadN}4`, section: "GAAS" as const, category: "fine-dining", isFeatured: false },
      ].map((p) => db.place.create({ data: { ...p, city: "Kathmandu", name: `Seeded ${p.category} ${TAG}`, addedById: null } })),
    );
    const out = execFileSync(process.execPath, ["--import", "tsx", "scripts/clear-places.ts", "--yes"], { encoding: "utf8" });
    const file = /Backup written and checked: (\S+)/.exec(out)?.[1];
    expect(file).toBeTruthy();
    expect(existsSync(file!)).toBe(true);
    // The backup was confirmed before the clearing line was printed.
    expect(out.indexOf("Backup written and checked")).toBeLessThan(out.indexOf("Cleared"));
    const backup = JSON.parse(readFileSync(file!, "utf8"));
    expect(backup.places.map((p: { id: string }) => p.id)).toEqual(expect.arrayContaining(seeded.map((s) => s.id)));
    for (const s of seeded) expect((await db.place.findUniqueOrThrow({ where: { id: s.id } })).deletedAt).not.toBeNull();

    execFileSync(process.execPath, ["--import", "tsx", "scripts/clear-places.ts", "--restore", file!], { encoding: "utf8" });
    for (const s of seeded) expect((await db.place.findUniqueOrThrow({ where: { id: s.id } })).deletedAt).toBeNull();
    await db.place.deleteMany({ where: { id: { in: seeded.map((s) => s.id) } } });
    rmSync(file!);
  });
});
