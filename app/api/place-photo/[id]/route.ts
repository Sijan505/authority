import { canOpenApp, getViewer } from "@/lib/access";
import { db } from "@/lib/db";

/** Serves a place photo (Gaas, Baas, Kapas) to anyone who can open the app. */
export async function GET(
  _req: Request,
  ctx: RouteContext<"/api/place-photo/[id]">,
) {
  const viewer = await getViewer();
  if (!viewer || viewer.suspended || !canOpenApp(viewer))
    return new Response("Not found", { status: 404 });

  const { id } = await ctx.params;
  const photo = await db.placePhoto.findUnique({
    where: { id },
    select: { data: true, place: { select: { isHidden: true } } },
  });
  if (!photo || (photo.place.isHidden && !viewer.isAdmin))
    return new Response("Not found", { status: 404 });

  return new Response(Buffer.from(photo.data), {
    headers: {
      "Content-Type": "image/jpeg",
      // A photo's ID never points at different bytes, so browsers may keep it.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
