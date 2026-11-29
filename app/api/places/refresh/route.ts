import { refreshPlaces } from "@/lib/places/service";

/**
 * Daily refresh of stored Google data (vercel.json "schedules" → places-refresh).
 * Refreshes lat/lng and place IDs older than 25 days and clears lat/lng older than 30,
 * as Google's Places terms require. Protected by CRON_SECRET; Vercel sends it as a Bearer token.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await refreshPlaces({ limit: 500 });
  console.log("[places] scheduled refresh", result);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
