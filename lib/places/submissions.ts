import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { type SectionConfig, placeSections } from "@/config/places";
import { placeText } from "@/content/place-submissions";
import { db } from "@/lib/db";
import { safePhone } from "@/lib/places/osm";

/**
 * Members' places in Gaas, Baas and Kapas (the only places the lists show now).
 *
 * A member submits a place: it's saved as "pending" with their display name as "Added by", and
 * shows nowhere but in their own "Your places" and Admin → Places. An admin approves it
 * ("published": it shows on the list, newest first) or rejects it with a reason. Nothing is ever
 * hard-deleted: removing sets deletedAt.
 */

const L = placeText.limits;
const e = placeText.errors;

export type PlaceStatus = "pending" | "published" | "rejected";

/** Lowercase letters and digits only, so "Café  Mitra," and "cafe mitra" compare equal. */
export const normalize = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Same area: equal, or one contains the other ("Jhamsikhel" and "Jhamsikhel, Lalitpur"). */
export function sameArea(a: string, b: string) {
  const x = normalize(a);
  const y = normalize(b);
  return !!x && !!y && (x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `));
}

const text = (max: number) => z.string().trim().max(max);

/** The add (and admin edit) form, as the server checks it. */
export const placeSchema = z.object({
  name: z.string().trim().min(L.nameMin, e.name).max(L.nameMax, e.name),
  category: z.string().trim().min(1, e.category).max(40),
  area: z.string().trim().min(2, e.area).max(L.areaMax, e.area),
  highlights: z
    .array(z.string().trim().max(L.highlightMax, e.highlights))
    .transform((list) => [...new Set(list.filter(Boolean))])
    .pipe(z.array(z.string()).min(L.highlightsMin, e.highlights).max(L.highlightsMax, e.highlights)),
  why: z.string().trim().min(L.whyMin, e.why).max(L.whyMax, e.why),
  phone: text(L.phoneMax).optional().default(""),
  hours: z.string().trim().max(L.hoursMax, e.hours).optional().default(""),
});
export type PlaceInput = z.infer<typeof placeSchema>;

/** Reads the form's fields (highlights come as up to three "highlight" inputs). */
export function readPlaceForm(formData: FormData) {
  return placeSchema.safeParse({
    name: formData.get("name") ?? "",
    category: formData.get("category") ?? "",
    area: formData.get("area") ?? "",
    highlights: formData.getAll("highlight").map(String).slice(0, 6),
    why: formData.get("why") ?? "",
    phone: formData.get("phone") ?? "",
    hours: formData.get("hours") ?? "",
  });
}

/** Checks the parts the schema can't: the category belongs to the section, the phone is valid. */
export function checkPlace(section: SectionConfig, v: PlaceInput): { errors: Record<string, string> } | { category: { key: string; label: string }; phone: string | null } {
  const category = section.categories.find((c) => c.key === v.category);
  if (!category) return { errors: { category: e.category } };
  const phone = v.phone ? safePhone(v.phone) : null;
  if (v.phone && !phone) return { errors: { phone: e.phone } };
  return { category, phone };
}

/** First error per field, for the form. */
export const fieldErrorsOf = (err: z.ZodError) => {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
};

/**
 * Places that look like the same one: same section, same name (ignoring case, accents and
 * punctuation) and the same area. Pending and published places count; rejected and removed don't.
 */
export async function findDuplicates(sectionDb: SectionConfig["db"], name: string, area: string, exceptId?: string) {
  const key = normalize(name);
  if (!key) return [];
  const first = key.split(" ")[0];
  const candidates = await db.place.findMany({
    where: {
      section: sectionDb,
      deletedAt: null,
      status: { in: ["pending", "published"] },
      addedById: { not: null },
      name: { contains: first, mode: "insensitive" },
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
    select: { id: true, osmId: true, name: true, address: true, status: true },
    take: 50,
  });
  return candidates.filter((c) => normalize(c.name) === key && sameArea(c.address ?? "", area));
}

/** How many places the member submitted in the last 24 hours (removed ones count too). */
export function submittedToday(userId: string, now = new Date()) {
  return db.place.count({ where: { addedById: userId, createdAt: { gt: new Date(now.getTime() - 86_400_000) } } });
}

/** Only members' places an admin approved, and never removed or hidden ones. */
export const publishedWhere = (sectionDb: SectionConfig["db"], category?: string | null): Prisma.PlaceWhereInput => ({
  section: sectionDb,
  status: "published",
  deletedAt: null,
  isHidden: false,
  addedById: { not: null },
  ...(category ? { category } : {}),
});

export const placePhotoUrl = (id: string) => `/api/place-photo/${id}`;

/** A section's list: published places, newest first, each with its cover photo. */
export async function listPublished(section: SectionConfig, category?: string | null, take = 200) {
  const rows = await db.place.findMany({
    where: publishedWhere(section.db, category),
    orderBy: [{ reviewedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    take,
    select: {
      id: true,
      osmId: true,
      name: true,
      address: true,
      category: true,
      typeLabel: true,
      highlights: true,
      addedByName: true,
      addedBy: { select: { name: true } },
      photos: { orderBy: [{ position: "asc" }, { createdAt: "asc" }], take: 1, select: { id: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    osmId: r.osmId,
    name: r.name,
    area: r.address ?? "",
    type: r.typeLabel,
    highlights: r.highlights,
    addedBy: r.addedByName || r.addedBy?.name || null,
    cover: r.photos[0] ? placePhotoUrl(r.photos[0].id) : null,
  }));
}
export type PublishedPlace = Awaited<ReturnType<typeof listPublished>>[number];

/** Who may see a place: published to every member; pending or rejected to its author and admins. */
export function canSeePlace(
  p: { status: string; deletedAt: Date | null; isHidden: boolean; addedById: string | null },
  viewer: { user: { id: string }; isAdmin: boolean },
) {
  if (viewer.isAdmin) return !p.deletedAt;
  if (p.deletedAt || p.isHidden) return false;
  return p.status === "published" || p.addedById === viewer.user.id;
}

/** The section a stored place belongs to. */
export const sectionOfDb = (db: string) => placeSections.find((s) => s.db === db)!;

/** "m-<section>-<name>", "-2" when taken: the place's ID in its link. */
export async function newPlaceId(section: SectionConfig, name: string) {
  // At most 10 words and 50 characters, so the ID always passes isMemberId (lib/places/osm.ts).
  const slug =
    normalize(name)
      .split(" ")
      .slice(0, 10)
      .join("-")
      .slice(0, 50)
      .replace(/-+$/, "") || "place";
  const stem = `m-${section.key}-${slug}`;
  const taken = new Set((await db.place.findMany({ where: { osmId: { startsWith: stem } }, select: { osmId: true } })).map((p) => p.osmId));
  let id = stem;
  for (let n = 2; taken.has(id); n++) id = `${stem}-${n}`;
  return id;
}
