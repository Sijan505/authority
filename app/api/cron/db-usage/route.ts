import { checkDbStorage } from "@/lib/db-usage";

/**
 * Daily storage check (vercel.json "crons"): raises an alert on the admin Problems page when the
 * database passes 70%, 85% or 95% of its allowance. With CRON_SECRET set in the project, only
 * Vercel's scheduler (which sends it) may run it. Without one, anyone may, which is harmless:
 * the check only reads sizes, never raises the same alert twice, and answers only "ok".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response("Unauthorized", { status: 401 });
  await checkDbStorage();
  return Response.json({ ok: true });
}
