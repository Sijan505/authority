"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sectionByKey } from "@/config/places";
import { copy } from "@/content/copy";
import { AccessError, canOpenApp, getViewer } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { resolveCity } from "@/lib/places/logic";
import { isMemberId, safePhone, safeUrl } from "@/lib/places/osm";
import { PLACE_PHOTOS_PER_UPLOAD, PLACE_PHOTO_MAX_BYTES } from "@/lib/photo";
import { type ActionState, slugify } from "@/lib/validation";

// Members' own picks in Gaas, Baas and Kapas, and the photos anyone in the app adds to a place.
// Picks and photos go live straight away; the member who added them, or an admin, can remove them.

const t = copy.places.member;

const MAX_PER_UPLOAD = PLACE_PHOTOS_PER_UPLOAD;
const MAX_PER_PLACE = 30;

async function member() {
  const viewer = await getViewer();
  if (!viewer || viewer.suspended || !canOpenApp(viewer))
    throw new AccessError(t.noAccess);
  return viewer;
}

/** The uploaded photos as JPEG bytes, or an error message. */
async function readPhotos(
  formData: FormData,
  min: number,
): Promise<Uint8Array<ArrayBuffer>[] | string> {
  const files = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length < min) return t.needPhoto;
  if (files.length > MAX_PER_UPLOAD) return t.tooManyPhotos(MAX_PER_UPLOAD);
  const out: Uint8Array<ArrayBuffer>[] = [];
  for (const f of files) {
    if (f.size > PLACE_PHOTO_MAX_BYTES) return t.photoTooBig;
    const bytes = new Uint8Array(await f.arrayBuffer());
    // The phone always sends a JPEG; anything else is refused.
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff)
      return t.photoType;
    out.push(bytes);
  }
  return out;
}

const pickSchema = z.object({
  section: z.string(),
  city: z.string().optional().default(""),
  name: z.string().trim().min(2, t.errors.name).max(120, t.errors.name),
  category: z.string().trim().max(40),
  area: z.string().trim().min(2, t.errors.area).max(200),
  phone: z.string().trim().max(40).optional().default(""),
  website: z.string().trim().max(500).optional().default(""),
  description: z
    .string()
    .trim()
    .min(10, t.errors.description)
    .max(500, t.errors.descriptionLong),
});

/** Adds a member's own pick, with at least one photo, then opens its page. */
export async function addMemberPlace(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let target = "";
  const result = await runAction(
    "member-place",
    { max: 10, windowSeconds: 3600 },
    async (): Promise<ActionState> => {
      const viewer = await member();
      const v = pickSchema.safeParse(
        Object.fromEntries(
          [
            "section",
            "city",
            "name",
            "category",
            "area",
            "phone",
            "website",
            "description",
          ].map((k) => [k, formData.get(k) ?? ""]),
        ),
      );
      if (!v.success) {
        const errors = Object.fromEntries(
          v.error.issues.map((i) => [String(i.path[0]), i.message]),
        );
        return { message: v.error.issues[0]?.message ?? t.errors.form, errors };
      }
      const d = v.data;
      const section = sectionByKey(d.section);
      if (!section) return { message: t.errors.form };
      const { city } = resolveCity(viewer.user.city, d.city, viewer.isAdmin);
      if (!city) return { message: t.errors.city };
      const cat = section.categories.find((c) => c.key === d.category);
      if (!cat)
        return {
          message: t.errors.category,
          errors: { category: t.errors.category },
        };
      const phone = d.phone ? safePhone(d.phone) : null;
      if (d.phone && !phone)
        return { message: t.errors.phone, errors: { phone: t.errors.phone } };
      const website = d.website ? safeUrl(d.website) : null;
      if (d.website && !website)
        return {
          message: t.errors.website,
          errors: { website: t.errors.website },
        };

      const where = { section: section.db, city };
      const same = await db.place.findFirst({
        where: {
          ...where,
          isHidden: false,
          name: { equals: d.name, mode: "insensitive" },
          OR: [{ isFeatured: true }, { addedById: { not: null } }],
        },
        select: { osmId: true },
      });
      if (same)
        return {
          message: t.errors.duplicate,
          errors: { name: t.errors.duplicate },
        };

      const photos = await readPhotos(formData, 1);
      if (typeof photos === "string")
        return { message: photos, errors: { photos } };

      // m-kathmandu-the-place-name, -2 if taken.
      const stem = `m-${city.toLowerCase()}-${
        slugify(d.name)
          .replace(/[^a-z0-9-]/g, "")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 60) || "place"
      }`;
      const taken = new Set(
        (
          await db.place.findMany({
            where: { osmId: { startsWith: stem } },
            select: { osmId: true },
          })
        ).map((p) => p.osmId),
      );
      let osmId = stem;
      for (let n = 2; taken.has(osmId); n++) osmId = `${stem}-${n}`;
      if (!isMemberId(osmId))
        return { message: t.errors.name, errors: { name: t.errors.name } };

      const place = await db.place.create({
        data: {
          osmId,
          ...where,
          name: d.name,
          category: cat.key,
          typeLabel: cat.label,
          address: d.area,
          phone,
          website,
          description: d.description,
          addedById: viewer.user.id,
          photos: {
            create: photos.map((data) => ({ data, userId: viewer.user.id })),
          },
        },
        select: { id: true },
      });
      await audit(db, {
        actorId: viewer.user.id,
        action: "place.member-add",
        targetType: "place",
        targetId: osmId,
        details: {
          section: section.db,
          city,
          name: d.name,
          photos: photos.length,
          row: place.id,
        },
      });
      revalidatePath("/app/places", "layout");
      target = `/app/places/${section.key}/${osmId}${!viewer.isAdmin && viewer.user.city === city ? "" : `?city=${city}`}`;
      return { ok: true, message: t.added };
    },
  );
  if (result.ok && target) redirect(target);
  return result;
}

/** Adds photos to any place in the app (an Authority pick or a member's). */
export async function addPlacePhotos(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(
    "place-photos",
    { max: 30, windowSeconds: 3600 },
    async (): Promise<ActionState> => {
      const viewer = await member();
      const placeId = String(formData.get("placeId") ?? "");
      const place = await db.place.findUnique({
        where: { id: placeId },
        select: {
          id: true,
          osmId: true,
          isHidden: true,
          isFeatured: true,
          addedById: true,
          _count: { select: { photos: true } },
        },
      });
      if (!place || place.isHidden || (!place.isFeatured && !place.addedById))
        return { message: t.errors.form };
      const photos = await readPhotos(formData, 1);
      if (typeof photos === "string") return { message: photos };
      if (place._count.photos + photos.length > MAX_PER_PLACE)
        return { message: t.placeFull(MAX_PER_PLACE) };
      await db.placePhoto.createMany({
        data: photos.map((data) => ({
          data,
          placeId: place.id,
          userId: viewer.user.id,
        })),
      });
      await audit(db, {
        actorId: viewer.user.id,
        action: "place.photo-add",
        targetType: "place",
        targetId: place.osmId,
        details: { photos: photos.length },
      });
      revalidatePath("/app/places", "layout");
      return { ok: true, message: t.photosAdded(photos.length) };
    },
  );
}

/** Removes a photo: the member who added it, or an admin. */
export async function removePlacePhoto(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(
    "place-photos",
    { max: 60, windowSeconds: 3600 },
    async (): Promise<ActionState> => {
      const viewer = await member();
      const photo = await db.placePhoto.findUnique({
        where: { id: String(formData.get("photoId") ?? "") },
        select: { id: true, userId: true, place: { select: { osmId: true } } },
      });
      if (!photo || (photo.userId !== viewer.user.id && !viewer.isAdmin))
        return { message: t.errors.notYours };
      await db.placePhoto.delete({ where: { id: photo.id } });
      await audit(db, {
        actorId: viewer.user.id,
        action: "place.photo-remove",
        targetType: "place",
        targetId: photo.place.osmId,
        details: { photo: photo.id, by: photo.userId },
      });
      revalidatePath("/app/places", "layout");
      return { ok: true, message: t.photoRemoved };
    },
  );
}

/** Removes a member's pick (and its photos): the member who added it, or an admin. */
export async function removeMemberPlace(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let back = "";
  const result = await runAction(
    "member-place",
    { max: 30, windowSeconds: 3600 },
    async (): Promise<ActionState> => {
      const viewer = await member();
      const place = await db.place.findUnique({
        where: { id: String(formData.get("placeId") ?? "") },
        select: {
          id: true,
          osmId: true,
          section: true,
          addedById: true,
          isFeatured: true,
          name: true,
        },
      });
      if (
        !place ||
        place.isFeatured ||
        !place.addedById ||
        (place.addedById !== viewer.user.id && !viewer.isAdmin)
      )
        return { message: t.errors.notYours };
      await db.place.delete({ where: { id: place.id } });
      await audit(db, {
        actorId: viewer.user.id,
        action: "place.member-remove",
        targetType: "place",
        targetId: place.osmId,
        details: { name: place.name, by: place.addedById },
      });
      revalidatePath("/app/places", "layout");
      back = `/app/places/${place.section.toLowerCase()}`;
      return { ok: true };
    },
  );
  if (result.ok && back) redirect(back);
  return result;
}
