import { canOpenApp, getViewer } from "@/lib/access";
import { visibleCollabWhere } from "@/lib/brand-collab-access";
import { readCollabPhoto } from "@/lib/brand-collab-photo";
import { db } from "@/lib/db";

const headers = {
  "Content-Type": "image/jpeg",
  "Cache-Control": "private, max-age=86400",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
};

/** A brand collab's photo: for members and admins only, from the private Blob store. */
export async function GET(_req: Request, ctx: RouteContext<"/api/brand-collab-photo/[id]">) {
  const viewer = await getViewer();
  if (!viewer || viewer.suspended || !canOpenApp(viewer) || (viewer.plan !== "PRO" && !viewer.isAdmin)) return new Response("Not found", { status: 404 });
  const { id } = await ctx.params;
  const collab = await db.brandCollab.findFirst({ where: { id, ...visibleCollabWhere(viewer) }, select: { photoPath: true } });
  if (!collab?.photoPath) return new Response("Not found", { status: 404 });
  const stream = await readCollabPhoto(collab.photoPath);
  return stream ? new Response(stream, { headers }) : new Response("Not found", { status: 404 });
}
