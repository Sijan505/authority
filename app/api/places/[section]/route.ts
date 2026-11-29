import { sectionByKey } from "@/config/places";
import { getViewer } from "@/lib/access";
import { PlacesError } from "@/lib/places/google-api";
import { GOOGLE_ATTRIBUTION, parseFilters, resolveCity } from "@/lib/places/logic";
import { listSection } from "@/lib/places/service";

// Google data is never cached (Maps Platform terms), and responses are per user.
const headers = { "Cache-Control": "private, no-store" };

/**
 * GET /api/places/gaas?category=cafe&minRating=4&maxKm=5&sort=rating[&city=Pokhara]
 * The same list as the page, as JSON. Every item carries `attribution` ("Source: Google");
 * the Google API key is only used server-side and never appears here.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/places/[section]">) {
  const section = sectionByKey((await ctx.params).section);
  if (!section) return Response.json({ error: "Unknown section." }, { status: 404, headers });
  const viewer = await getViewer();
  if (!viewer || viewer.suspended) return Response.json({ error: "Please sign in." }, { status: 401, headers });

  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { city } = resolveCity(viewer.user.city, sp.city);
  if (!city) return Response.json({ error: "Choose a city: Kathmandu, Chitwan or Pokhara.", needsCity: true }, { status: 400, headers });

  try {
    const { origin, items } = await listSection(section, city, parseFilters(section, sp));
    return Response.json({ attribution: GOOGLE_ATTRIBUTION, section: section.key, city, distanceFrom: origin.kind, items }, { headers });
  } catch (err) {
    console.error(`[places] api list ${section.key} ${city}:`, err instanceof PlacesError ? `${err.reason}: ${err.message}` : err);
    return Response.json({ error: "We can't load places right now. Please try again in a few minutes." }, { status: 503, headers });
  }
}
