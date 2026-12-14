import { getViewer, visibleSince } from "@/lib/access";
import { db } from "@/lib/db";
import { blockedEitherWay } from "@/lib/social";

/**
 * Serves a photo sent in messages. A private message's photo is only for its sender and
 * recipient. A group chat photo is for members (and admins), unless the sender and viewer
 * blocked each other or an admin removed the message. `?size=small` gives the 800 px copy.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/message-photo/[kind]/[id]">) {
  const notFound = () => new Response("Not found", { status: 404 });
  const viewer = await getViewer();
  if (!viewer || viewer.suspended) return notFound();

  const { kind, id } = await ctx.params;
  const small = new URL(req.url).searchParams.get("size") === "small";
  const pick = { data: !small, dataSmall: small } as const;
  // Nothing sent before the viewer joined (lib/access.ts visibleSince).
  const since = visibleSince(viewer);
  const tooOld = (createdAt: Date) => !!since && createdAt < since;
  let bytes: Uint8Array | null | undefined;

  if (kind === "dm") {
    const photo = await db.messagePhoto.findUnique({ where: { id }, select: { ...pick, message: { select: { senderId: true, recipientId: true, createdAt: true } } } });
    const me = viewer.user.id;
    if (!photo || (photo.message.senderId !== me && photo.message.recipientId !== me) || tooOld(photo.message.createdAt)) return notFound();
    bytes = small ? photo.dataSmall : photo.data;
  } else if (kind === "group") {
    if (viewer.plan !== "PRO") return notFound();
    const photo = await db.groupMessagePhoto.findUnique({ where: { id }, select: { ...pick, groupMessage: { select: { userId: true, removedAt: true, createdAt: true } } } });
    if (!photo || tooOld(photo.groupMessage.createdAt)) return notFound();
    const { userId, removedAt } = photo.groupMessage;
    if (removedAt && !viewer.isAdmin) return notFound();
    if (userId !== viewer.user.id && (await blockedEitherWay(viewer.user.id, userId))) return notFound();
    bytes = small ? photo.dataSmall : photo.data;
  } else return notFound();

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
