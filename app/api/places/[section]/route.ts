import { sectionByKey } from "@/config/places";
import { canOpenApp, getViewer } from "@/lib/access";
import { listPublished } from "@/lib/places/submissions";

const headers = { "Cache-Control": "private, no-store" };

/**
 * GET /api/places/gaas[?category=restaurant]: the same list as the page, as JSON. Published places
 * members added, newest first. Members and admins only.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/places/[section]">) {
  const section = sectionByKey((await ctx.params).section);
  if (!section) return Response.json({ error: "Unknown section." }, { status: 404, headers });
  const viewer = await getViewer();
  if (!viewer || viewer.suspended || !canOpenApp(viewer)) return Response.json({ error: "Please sign in." }, { status: 401, headers });

  const category = new URL(req.url).searchParams.get("category");
  const valid = category && section.categories.some((c) => c.key === category) ? category : null;
  try {
    return Response.json({ section: section.key, category: valid, items: await listPublished(section, valid) }, { headers });
  } catch (err) {
    console.error(`[places] api list ${section.key}:`, err);
    return Response.json({ error: "We can't load places right now. Please try again in a few minutes." }, { status: 503, headers });
  }
}
