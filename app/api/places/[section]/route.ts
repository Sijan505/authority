import { browseCities, sectionByKey } from "@/config/places";
import { getViewer } from "@/lib/access";
import { OSM_ATTRIBUTION, parseFilters, resolveCity } from "@/lib/places/logic";
import { listSection } from "@/lib/places/service";

const headers = { "Cache-Control": "private, no-store" };

/**
 * GET /api/places/gaas?category=cafe&maxKm=5&sort=distance[&city=Pokhara]
 * The same list as the page, as JSON. Every item carries `attribution` (OpenStreetMap).
 */
export async function GET(req: Request, ctx: RouteContext<"/api/places/[section]">) {
  const section = sectionByKey((await ctx.params).section);
  if (!section) return Response.json({ error: "Unknown section." }, { status: 404, headers });
  const viewer = await getViewer();
  if (!viewer || viewer.suspended) return Response.json({ error: "Please sign in." }, { status: 401, headers });

  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { city } = resolveCity(viewer.user.city, sp.city, viewer.isAdmin);
  if (!city) return Response.json({ error: `Choose a city: ${browseCities.join(", ")}.`, needsCity: true }, { status: 400, headers });

  try {
    const { origin, syncing, items } = await listSection(section, city, parseFilters(section, sp));
    return Response.json({ attribution: OSM_ATTRIBUTION, section: section.key, city, distanceFrom: origin.kind, syncing, items }, { headers });
  } catch (err) {
    console.error(`[places] api list ${section.key} ${city}:`, err);
    return Response.json({ error: "We can't load places right now. Please try again in a few minutes." }, { status: 503, headers });
  }
}
