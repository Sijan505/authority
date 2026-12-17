import "server-only";
import { del, get, put } from "@vercel/blob";
import sharp from "sharp";
import { COLLAB_PHOTO_EDGE } from "@/lib/brand-collabs";

/**
 * A brand collab's photo in the private Vercel Blob store. The admin's browser shrinks it first;
 * the server processes it again (upright, 1600 px on the long side, JPEG, no metadata).
 */
export async function saveCollabPhoto(collabId: string, file: File) {
  const original = Buffer.from(await file.arrayBuffer());
  const data = await sharp(original, { failOn: "error" })
    .rotate()
    .resize(COLLAB_PHOTO_EDGE, COLLAB_PHOTO_EDGE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  const stored = await put(`brand-collabs/${collabId}/photo.jpg`, data, {
    access: "private",
    contentType: "image/jpeg",
    addRandomSuffix: true,
    cacheControlMaxAge: 60 * 60 * 24 * 365,
  });
  return stored.pathname;
}

export async function readCollabPhoto(path: string) {
  const file = await get(path, { access: "private" });
  return file && file.statusCode === 200 ? file.stream : null;
}

/** Best effort: a photo left behind costs a little storage, nothing more. */
export async function deleteCollabPhoto(path: string | null | undefined) {
  if (path) await del(path).catch(() => {});
}
