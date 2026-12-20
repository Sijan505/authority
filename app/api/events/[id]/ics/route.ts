import { canOpenApp, getViewer } from "@/lib/access";
import { db } from "@/lib/db";
import { eventIcs } from "@/lib/events";
import { canSeeEvents } from "@/lib/events-server";
import { siteUrl } from "@/lib/site-url";

/** GET /api/events/:id/ics: the event as a calendar file, for members and admins. */
export async function GET(_req: Request, ctx: RouteContext<"/api/events/[id]/ics">) {
  const { id } = await ctx.params;
  const viewer = await getViewer();
  if (!viewer || viewer.suspended || !canOpenApp(viewer)) return new Response("Please sign in.", { status: 401 });
  if (!(await canSeeEvents(viewer))) return new Response("Events are for members.", { status: 403 });
  const event = await db.event.findFirst({ where: { id, ...(viewer.isAdmin ? {} : { published: true }) } });
  if (!event) return new Response("Not found.", { status: 404 });

  const slug = event.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "event";
  return new Response(eventIcs(event, `${siteUrl()}/app/events/${event.id}`), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
