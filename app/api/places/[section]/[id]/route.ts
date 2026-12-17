import { sectionByKey } from "@/config/places";
import { getViewer } from "@/lib/access";
import { isPlaceId } from "@/lib/places/osm";
import { placeDetail } from "@/lib/places/service";

const headers = { "Cache-Control": "private, no-store" };

/** GET /api/places/gaas/{id}: one place's details. Places the viewer may not see (pending, removed) 404. */
export async function GET(_req: Request, ctx: RouteContext<"/api/places/[section]/[id]">) {
  const { section: key, id } = await ctx.params;
  const section = sectionByKey(key);
  if (!section || !isPlaceId(id)) return Response.json({ error: "Not found." }, { status: 404, headers });
  const viewer = await getViewer();
  if (!viewer || viewer.suspended) return Response.json({ error: "Please sign in." }, { status: 401, headers });

  try {
    const place = await placeDetail(id, section, viewer);
    if (!place) return Response.json({ error: "This place isn't available." }, { status: 404, headers });
    return Response.json(place, { headers });
  } catch (err) {
    console.error(`[places] api detail ${id}:`, err);
    return Response.json({ error: "We can't load this place right now. Please try again in a few minutes." }, { status: 503, headers });
  }
}
