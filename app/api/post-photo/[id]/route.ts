import { getViewer, hiddenUserIds } from "@/lib/access";
import { db } from "@/lib/db";

/**
 * Serves a forum post's photo to the people who can read that post: members of its field
 * (admins: every field). Removed posts and people blocked either way get nothing.
 * `?size=small` gives the 800 px copy.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/post-photo/[id]">) {
  const notFound = () => new Response("Not found", { status: 404 });
  const viewer = await getViewer();
  if (!viewer || viewer.suspended || viewer.plan !== "PRO") return notFound();

  const { id } = await ctx.params;
  const small = new URL(req.url).searchParams.get("size") === "small";
  const photo = await db.discussionPhoto.findUnique({
    where: { id },
    select: { data: !small, dataSmall: small, post: { select: { removedAt: true, userId: true, fieldId: true } } },
  });
  if (!photo) return notFound();
  const { post } = photo;
  // Admins can still see a removed post's photo, for moderation.
  if (post.removedAt && !viewer.isAdmin) return notFound();
  if (!viewer.staff && post.fieldId !== viewer.user.fieldId) return notFound();
  if ((await hiddenUserIds(viewer.user.id)).includes(post.userId)) return notFound();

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
