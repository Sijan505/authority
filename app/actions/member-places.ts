"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { copy } from "@/content/copy";
import { AccessError, canOpenApp, getViewer } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { PLACE_PHOTOS_PER_UPLOAD, PLACE_PHOTO_MAX_BYTES } from "@/lib/photo";
import type { ActionState } from "@/lib/validation";

// Members' own picks in Gaas, Baas and Kapas, and the photos anyone in the app adds to a place.
// New places are added through app/actions/places.ts (they need an admin's approval). Photos added
// to a published place go live straight away; the member who added them, or an admin, can remove them.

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
          status: true,
          deletedAt: true,
          _count: { select: { photos: true } },
        },
      });
      if (!place || place.isHidden || place.deletedAt || place.status !== "published" || !place.addedById)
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
      // Soft delete, so it can be restored.
      await db.place.update({ where: { id: place.id }, data: { deletedAt: new Date() } });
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
