import { getViewer } from "@/lib/access";
import { db } from "@/lib/db";

/**
 * Serves a photo from an article. Anyone may see photos of a published article;
 * a draft's photos are shown only to admins and the article's author.
 * `?size=small` gives the 800 px copy.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/article-photo/[id]">) {
  const { id } = await ctx.params;
  const small = new URL(req.url).searchParams.get("size") === "small";
  const photo = await db.articlePhoto.findUnique({
    where: { id },
    select: {
      data: !small,
      dataSmall: small,
      article: { select: { status: true, publishedAt: true, authorId: true } },
    },
  });
  if (!photo) return new Response("Not found", { status: 404 });

  const { status, publishedAt, authorId } = photo.article;
  const isPublic = status === "PUBLISHED" && !!publishedAt && publishedAt <= new Date();
  if (!isPublic) {
    const viewer = await getViewer();
    if (!viewer || !(viewer.isAdmin || (authorId && viewer.user.id === authorId)))
      return new Response("Not found", { status: 404 });
  }

  const bytes = small ? photo.dataSmall : photo.data;
  return new Response(Buffer.from(bytes!), {
    headers: {
      "Content-Type": "image/jpeg",
      // A photo's ID never points at different bytes (a replaced photo gets a new ID).
      "Cache-Control": isPublic ? "public, max-age=86400" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
