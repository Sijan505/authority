import "server-only";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { checkAdminCredentials, isAdminUsername } from "@/lib/admin-password";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { CODE_MAX, normalizeUsername, verifyCode } from "@/lib/access-code";
import { ipFromHeaders, rateLimit } from "@/lib/rate-limit";

/**
 * The account an admin username signs in as: one per admin, admin-only (role ADMIN, no
 * onboarding, no membership), so admins never show up or count as members.
 */
async function adminAccount(username: string, ip: string) {
  const email = `${username}@admin.invalid`;
  const user = await db.user.upsert({
    where: { email },
    create: { email, name: `Admin (${username})`, role: "ADMIN" },
    update: { role: "ADMIN" },
  });
  if (user.status === "SUSPENDED") return null;
  await audit(db, { actorId: user.id, action: "admin.password_login", targetType: "user", targetId: user.id, details: { ip, username } });
  // "via" makes the session an admin-login one, which lasts ADMIN_PASSWORD_SESSION_HOURS (lib/access.ts).
  return { id: user.id, email: user.email, name: user.name, via: "admin-login" };
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/signin", error: "/signin" }, // the username-and-code screen
  providers: [
    // Members sign in to the app with a username and a code an admin gave them
    // (components/AuthPanel.tsx; made in Admin → Members, app/actions/admin-logins.ts).
    CredentialsProvider({
      id: "member-code",
      name: "Member",
      credentials: { username: { type: "text" }, code: { type: "password" } },
      async authorize(credentials, req) {
        const raw = (req.headers ?? {}) as Record<string, string | string[] | undefined>;
        const h = new Headers();
        for (const k of ["x-forwarded-for", "x-real-ip"]) {
          const v = raw[k];
          if (v) h.set(k, Array.isArray(v) ? v[0] : v);
        }
        const username = normalizeUsername(credentials?.username ?? "").slice(0, 40);
        const code = (credentials?.code ?? "").slice(0, CODE_MAX);
        if (!username || !code) return null;
        // Per device and per username, so neither guessing many codes nor many usernames works.
        if (!(await rateLimit(`member-login:${ipFromHeaders(h)}`, 10, 15 * 60))) throw new Error("rate");
        if (!(await rateLimit(`member-login:${username}`, 10, 60 * 60))) throw new Error("rate");

        // Admins sign in on the same screen with their admin username and code (ADMIN_LOGINS).
        if (isAdminUsername(username)) {
          if (!(await rateLimit("admin-login:all", 20, 60 * 60))) throw new Error("rate");
          const admin = checkAdminCredentials(username, code.trim());
          return admin ? adminAccount(admin, ipFromHeaders(h)) : null;
        }

        const user = await db.user.findUnique({ where: { username }, omit: { accessCodeHash: false } });
        if (!(await verifyCode(code, user?.accessCodeHash)) || !user) return null;
        if (user.status === "SUSPENDED") throw new Error("suspended");
        await audit(db, { actorId: user.id, action: "member.code_login", targetType: "user", targetId: user.id, details: { ip: ipFromHeaders(h) } });
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
    // The admin username and code on its own page too (/admin-login).
    CredentialsProvider({
      id: "admin-login",
      name: "Admin",
      credentials: { username: { type: "text" }, password: { type: "password" } },
      async authorize(credentials, req) {
        const raw = (req.headers ?? {}) as Record<string, string | string[] | undefined>;
        const h = new Headers();
        for (const k of ["x-forwarded-for", "x-real-ip"]) {
          const v = raw[k];
          if (v) h.set(k, Array.isArray(v) ? v[0] : v);
        }
        const ip = ipFromHeaders(h);
        // Per IP, plus a site-wide cap so guessing spread over many IPs is also stopped.
        if (!(await rateLimit(`admin-login:${ip}`, 5, 15 * 60))) throw new Error("rate");
        if (!(await rateLimit("admin-login:all", 20, 60 * 60))) throw new Error("rate");
        if (!credentials?.username || !credentials.password) return null;
        const admin = checkAdminCredentials(credentials.username, credentials.password);
        return admin ? adminAccount(admin, ip) : null;
      },
    }),
  ],
  callbacks: {
    // Only the two username sign-ins exist; each checks everything in its authorize().
    async signIn({ account }) {
      return account?.provider === "member-code" || account?.provider === "admin-login";
    },

    async jwt({ token, account, user }) {
      if (account && token.email) {
        const row = await db.user.findUnique({ where: { email: token.email.toLowerCase() }, select: { id: true } });
        token.uid = row?.id;
        // The admin username on the sign-in screen counts as an admin-login session (see adminAccount).
        token.method = (user as { via?: string } | undefined)?.via ?? account.provider;
        token.loginAt = Date.now();
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) session.user.id = token.uid as string | undefined;
      session.method = token.method;
      session.loginAt = token.loginAt;
      return session;
    },
  },
};
