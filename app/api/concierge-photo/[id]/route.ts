import { getViewer } from "@/lib/access";
import { db } from "@/lib/db";

/**
 * Serves a Request Desk photo: only to the member whose request it is, and to admins.
 * `?size=small` gives the 800 px copy.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/concierge-photo/[id]">) {
  const notFound = () => new Response("Not found", { status: 404 });
  const viewer = await getViewer();
  if (!viewer || viewer.suspended) return notFound();

  const { id } = await ctx.params;
  const small = new URL(req.url).searchParams.get("size") === "small";
  const photo = await db.conciergePhoto.findUnique({
    where: { id },
    select: { data: !small, dataSmall: small, message: { select: { request: { select: { userId: true } } } } },
  });
  if (!photo || (!viewer.isAdmin && photo.message.request.userId !== viewer.user.id)) return notFound();

  const bytes = small ? photo.dataSmall : photo.data;
  return new Response(Buffer.from(bytes!), {
    headers: {
      "Content-Type": "image/jpeg",
      // A photo's ID never points at different bytes.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
