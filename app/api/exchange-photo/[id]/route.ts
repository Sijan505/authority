import { getViewer } from "@/lib/access";
import { db } from "@/lib/db";
import { findVisiblePost, inExchange } from "@/lib/exchange";

/**
 * An Exchange post's photo, for the people who can read the post: members who can see it,
 * its poster, and admins (who review it). Guests never get photos. `?size=small`: 800 px copy.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/exchange-photo/[id]">) {
  const notFound = () => new Response("Not found", { status: 404 });
  const viewer = await getViewer();
  if (!viewer || (!inExchange(viewer) && !viewer.isAdmin)) return notFound();

  const { id } = await ctx.params;
  const small = new URL(req.url).searchParams.get("size") === "small";
  const photo = await db.exchangePhoto.findUnique({ where: { id }, select: { postId: true, data: !small, dataSmall: small } });
  if (!photo || !(await findVisiblePost(viewer, photo.postId))) return notFound();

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
