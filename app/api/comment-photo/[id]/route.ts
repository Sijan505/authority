import { canUsePro, getViewer, hiddenUserIds } from "@/lib/access";
import { db } from "@/lib/db";

/**
 * Serves a comment's photo to the people who can read that comment: members in the article's
 * field and admins. Removed comments and people blocked either way get nothing.
 * `?size=small` gives the 800 px copy.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/comment-photo/[id]">) {
  const notFound = () => new Response("Not found", { status: 404 });
  const viewer = await getViewer();
  if (!viewer || viewer.suspended) return notFound();

  const { id } = await ctx.params;
  const small = new URL(req.url).searchParams.get("size") === "small";
  const photo = await db.commentPhoto.findUnique({
    where: { id },
    select: {
      data: !small,
      dataSmall: small,
      comment: { select: { removedAt: true, userId: true, article: { select: { fieldId: true } } } },
    },
  });
  if (!photo) return notFound();
  const { comment } = photo;
  // Admins can still see a removed comment's photo, for moderation.
  if (comment.removedAt && !viewer.isAdmin) return notFound();
  if (!canUsePro(viewer, comment.article.fieldId) && !viewer.isAdmin) return notFound();
  if ((await hiddenUserIds(viewer.user.id)).includes(comment.userId)) return notFound();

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
