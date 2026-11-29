import { sectionByKey } from "@/config/places";
import { getViewer } from "@/lib/access";
import { PlacesError } from "@/lib/places/google-api";
import { resolveCity } from "@/lib/places/logic";
import { placeDetail } from "@/lib/places/service";

const headers = { "Cache-Control": "private, no-store" };

/**
 * GET /api/places/gaas/{googlePlaceId}: one place's details and latest Google reviews.
 * The place and every review carry `attribution` ("Source: Google"). Hidden places 404.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/places/[section]/[id]">) {
  const { section: key, id } = await ctx.params;
  const section = sectionByKey(key);
  if (!section) return Response.json({ error: "Unknown section." }, { status: 404, headers });
  const viewer = await getViewer();
  if (!viewer || viewer.suspended) return Response.json({ error: "Please sign in." }, { status: 401, headers });
  const { city } = resolveCity(viewer.user.city, new URL(req.url).searchParams.get("city"));

  try {
    const place = await placeDetail(decodeURIComponent(id), section, city);
    if (!place) return Response.json({ error: "This place isn't available." }, { status: 404, headers });
    return Response.json(place, { headers });
  } catch (err) {
    console.error(`[places] api detail ${id}:`, err instanceof PlacesError ? `${err.reason}: ${err.message}` : err);
    return Response.json({ error: "We can't load this place right now. Please try again in a few minutes." }, { status: 503, headers });
  }
}
