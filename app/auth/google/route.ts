import NextAuth from "next-auth";
import { NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";

const handler = NextAuth(authOptions);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Starts Google sign-in from a plain link: /auth/google?callbackUrl=/app.
 *
 * next-auth's client signIn() makes three requests in JavaScript before the page moves, so on a
 * slow phone (or when scripts fail to load, as on older iPhones) a tap seemed to do nothing. This
 * route gets the CSRF token on the server and answers with a form that posts itself straight to
 * next-auth's own sign-in (so its rate limit and checks still apply), with a button if it doesn't.
 */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("callbackUrl") ?? "/dashboard";
  const callbackUrl = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";

  // next-auth's csrf action, in process: reuses the browser's token cookie or sets a new one.
  const csrfRes = await handler(new NextRequest(new URL("/api/auth/csrf", req.url), { headers: req.headers }), {
    params: Promise.resolve({ nextauth: ["csrf"] }),
  });
  const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Signing in · Authority</title>
<style>
  body{margin:0;min-height:100svh;display:grid;place-items:center;background:#fcfbf0;color:#3b1a12;font:16px/1.5 Georgia,serif;text-align:center}
  @media (prefers-color-scheme:dark){body{background:#191613;color:#f3ead6}}
  p{margin:0 0 1.25rem;letter-spacing:.04em}
  button{font:inherit;font-family:system-ui,sans-serif;font-size:15px;padding:.8rem 1.6rem;border:0;border-radius:999px;background:#8a5a14;color:#fff;cursor:pointer}
</style></head>
<body><form method="post" action="/api/auth/signin/google">
<input type="hidden" name="csrfToken" value="${esc(csrfToken)}">
<input type="hidden" name="callbackUrl" value="${esc(callbackUrl)}">
<p>Opening Google sign-in…</p>
<button type="submit">Continue with Google</button>
</form>
<script>document.forms[0].submit()</script>
</body></html>`;

  const res = new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
  for (const cookie of csrfRes.headers.getSetCookie()) res.headers.append("Set-Cookie", cookie);
  return res;
}
