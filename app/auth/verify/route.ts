import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { consumeToken } from "@/lib/password";

/** The link in the "confirm your email" message: confirms the email, then on to sign in. */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const userId = await consumeToken(token, "verify");
  if (userId) await db.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  return Response.redirect(new URL(`/app?verified=${userId ? "1" : "0"}`, req.url), 303);
}
