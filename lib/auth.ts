import "server-only";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider, { type GoogleProfile } from "next-auth/providers/google";
import { checkAdminCredentials } from "@/lib/admin-password";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { CODE_MAX, normalizeUsername, verifyCode } from "@/lib/access-code";
import { ipFromHeaders, rateLimit } from "@/lib/rate-limit";

export function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/signin", error: "/signin" },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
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

        const user = await db.user.findUnique({ where: { username }, omit: { accessCodeHash: false } });
        if (!(await verifyCode(code, user?.accessCodeHash)) || !user) return null;
        if (user.status === "SUSPENDED") throw new Error("suspended");
        await audit(db, { actorId: user.id, action: "member.code_login", targetType: "user", targetId: user.id, details: { ip: ipFromHeaders(h) } });
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
    // Username + password for the admin panel only (see /admin-login).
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
        if (!checkAdminCredentials(credentials.username, credentials.password)) return null;

        // The password admin shares one account with the first ADMIN_EMAILS address (if any).
        const email = adminEmails()[0] ?? "admin@authority.local";
        const user = await db.user.upsert({
          where: { email },
          create: { email, name: "Admin", role: "ADMIN", onboardedAt: null },
          update: { role: "ADMIN" },
        });
        if (user.status === "SUSPENDED") return null;
        await audit(db, { actorId: user.id, action: "admin.password_login", targetType: "user", targetId: user.id, details: { ip } });
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "admin-login" || account?.provider === "member-code") return true; // checked in authorize()
      if (account?.provider !== "google") return false;
      const google = profile as GoogleProfile | undefined;
      if (!google?.email || !google.email_verified) return "/signin?error=unverified";

      const email = google.email.toLowerCase();
      const role = adminEmails().includes(email) ? "ADMIN" : "MEMBER";
      const existing = await db.user.findUnique({ where: { email } });

      if (!existing) {
        // First sign-in: create the account. `email` is unique, so a parallel
        // first sign-in cannot create a second account.
        try {
          const user = await db.user.create({
            data: { email, googleId: account.providerAccountId, name: google.name, image: google.picture, role },
          });
          if (role === "ADMIN") {
            await audit(db, { actorId: null, action: "role.grant_admin", targetType: "user", targetId: user.id, details: { source: "ADMIN_EMAILS" } });
          }
        } catch (err) {
          if ((err as { code?: string }).code !== "P2002") throw err;
        }
        return true;
      }

      if (existing.googleId && existing.googleId !== account.providerAccountId) return "/signin?error=default";
      if (existing.status === "SUSPENDED") return "/signin?error=suspended";

      await db.user.update({
        where: { id: existing.id },
        data: { googleId: account.providerAccountId, image: google.picture, role },
      });
      if (existing.role !== role) {
        await audit(db, {
          actorId: null,
          action: role === "ADMIN" ? "role.grant_admin" : "role.revoke_admin",
          targetType: "user",
          targetId: existing.id,
          details: { source: "ADMIN_EMAILS" },
        });
      }
      return true;
    },

    async jwt({ token, account }) {
      if (account && token.email) {
        const user = await db.user.findUnique({ where: { email: token.email.toLowerCase() }, select: { id: true } });
        token.uid = user?.id;
        token.method = account.provider;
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
