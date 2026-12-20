import { getViewer } from "@/lib/access";
import { db } from "@/lib/db";
import { validPhotoLink } from "@/lib/photo-link";

/**
 * Serves a member's uploaded photo to: the member, admins, active members (who see
 * each other in the app), and anyone holding that member's card code (a venue
 * scanning the QR on /verify), anyone holding one of their ticket codes (/ticket), and a phone
 * showing a notification from them (a signed link).
 */
export async function GET(req: Request, ctx: RouteContext<"/api/photo/[id]">) {
  const { id } = await ctx.params;
  const code = new URL(req.url).searchParams.get("code");
  // The photo and the viewer are looked up side by side, which halves the database waits.
  // viewer.plan is "PRO" exactly for active members (and admins), the same test as
  // isActiveMember, without another query.
  const [user, viewer] = await Promise.all([
    db.user.findUnique({
      where: { id },
      select: { photo: true, memberCode: true },
    }),
    getViewer(),
  ]);
  if (!user?.photo) {
    console.warn(`[photo] 404 ${id}: no photo stored`);
    return new Response("Not found", { status: 404 });
  }

  // Holding the card code, or a notification's signed link (lib/photo-link.ts).
  const url = new URL(req.url).searchParams;
  let allowed = Boolean(code && user.memberCode && code === user.memberCode) || validPhotoLink(id, url.get("until"), url.get("sig"));
  // Holding one of their event tickets (the ticket page a venue opens by scanning its QR).
  const ticket = url.get("ticket");
  if (!allowed && ticket && ticket.length <= 40) allowed = (await db.eventTicket.count({ where: { code: ticket, userId: id } })) > 0;
  if (!allowed) {
    allowed =
      !!viewer &&
      !viewer.suspended &&
      (viewer.user.id === id || viewer.isAdmin || viewer.plan === "PRO");
  }
  if (!allowed) {
    // Why, without who: enough to tell a signed-out phone from a lapsed membership.
    const why = code
      ? "card code does not match"
      : !viewer
        ? "not signed in"
        : viewer.suspended
          ? "viewer suspended"
          : `viewer has no active membership (onboarded=${viewer.onboarded}, role=${viewer.user.role})`;
    console.warn(`[photo] 404 ${id}: ${why}`);
    return new Response("Not found", { status: 404 });
  }

  return new Response(Buffer.from(user.photo), {
    headers: {
      "Content-Type": "image/jpeg",
      // The URL changes whenever the photo does (?v=), so browsers may keep it.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
