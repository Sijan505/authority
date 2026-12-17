import "server-only";
import { del, get, put } from "@vercel/blob";
import sharp from "sharp";
import { placeText } from "@/content/place-submissions";

/**
 * Place photos in the private Vercel Blob store ("authority-place-photos").
 *
 * The phone resizes each photo and uploads it straight to Blob under uploadPrefix(userId), with a
 * short-lived token from /api/places/upload. When the member submits, the server reads each upload,
 * processes it again (turned upright, 1600 px on the long side, JPEG, every bit of metadata
 * including GPS location removed), stores it under places/<placeId>/, and deletes the upload. So
 * what's kept never depends on what the phone sent.
 */

const EDGE = placeText.limits.photoEdge;

/** Where a member's phone may upload: only their own folder. */
export const uploadPrefix = (userId: string) => `place-uploads/${userId}/`;

export const isOwnUpload = (path: string, userId: string) =>
  typeof path === "string" && path.startsWith(uploadPrefix(userId)) && /^[\w./-]{1,300}$/.test(path) && !path.includes("..");

async function readAll(stream: ReadableStream<Uint8Array>) {
  return Buffer.from(await new Response(stream).arrayBuffer());
}

/** The stored photo for an upload: processed, saved for the place, upload removed. */
export async function storePlacePhoto(uploadPath: string, placeId: string, index: number) {
  const file = await get(uploadPath, { access: "private", useCache: false });
  if (!file || file.statusCode !== 200) throw new Error(`upload missing: ${uploadPath}`);
  const original = await readAll(file.stream);
  // sharp keeps no metadata unless asked to, so EXIF (and its GPS location) is dropped here.
  const { data, info } = await sharp(original, { failOn: "error" })
    .rotate()
    .resize(EDGE, EDGE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });
  const stored = await put(`places/${placeId}/${index}.jpg`, data, {
    access: "private",
    contentType: "image/jpeg",
    addRandomSuffix: true,
    cacheControlMaxAge: 60 * 60 * 24 * 365,
  });
  await del(uploadPath).catch(() => {});
  return { blobPath: stored.pathname, width: info.width, height: info.height };
}

/** A stored photo's bytes as a stream, or null. */
export async function readPlacePhoto(blobPath: string) {
  const file = await get(blobPath, { access: "private" });
  return file && file.statusCode === 200 ? file.stream : null;
}

/** Forgets uploads a member made but never submitted with (best effort). */
export async function discardUploads(paths: string[]) {
  if (paths.length) await del(paths).catch(() => {});
}
