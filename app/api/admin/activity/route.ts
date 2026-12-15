import { getViewer } from "@/lib/access";
import { recentAdminActivity } from "@/lib/activity";

/** The admin activity panel: the last 50 changes admins made. Admins only. */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return new Response("Not found", { status: 404 });
  return Response.json(
    { entries: await recentAdminActivity() },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
