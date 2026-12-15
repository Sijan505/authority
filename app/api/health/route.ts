import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Server and database response times, in milliseconds. No data, just timings. */
export async function GET() {
  const rounds: number[] = [];
  for (let i = 0; i < 3; i++) {
    const t = performance.now();
    await db.$queryRaw`SELECT 1`;
    rounds.push(Math.round(performance.now() - t));
  }
  return Response.json(
    { region: process.env.VERCEL_REGION ?? "local", dbMs: rounds },
    { headers: { "Cache-Control": "no-store" } },
  );
}
