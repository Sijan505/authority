import { canOpenApp, getViewer } from "@/lib/access";
import { db } from "@/lib/db";
import { readPlacePhoto } from "@/lib/places/photo-store";
import { canSeePlace } from "@/lib/places/submissions";

const headers = {
  "Content-Type": "image/jpeg",
  // A photo's ID never points at different bytes, so browsers may keep it.
  "Cache-Control": "private, max-age=31536000, immutable",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
};

/**
 * Serves a place photo (Gaas, Baas, Kapas) to anyone who can open the app: from the private Blob
 * store, or from the database for older photos. A pending or rejected place's photos only to the
 * member who added it and admins; a removed place's to admins.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/place-photo/[id]">) {
  const viewer = await getViewer();
  if (!viewer || viewer.suspended || !canOpenApp(viewer)) return new Response("Not found", { status: 404 });

  const { id } = await ctx.params;
  const photo = await db.placePhoto.findUnique({
    where: { id },
    select: { data: true, blobPath: true, place: { select: { status: true, deletedAt: true, isHidden: true, addedById: true } } },
  });
  if (!photo || !canSeePlace(photo.place, viewer)) return new Response("Not found", { status: 404 });

  if (photo.blobPath) {
    const stream = await readPlacePhoto(photo.blobPath);
    return stream ? new Response(stream, { headers }) : new Response("Not found", { status: 404 });
  }
  return photo.data ? new Response(Buffer.from(photo.data), { headers }) : new Response("Not found", { status: 404 });
}
