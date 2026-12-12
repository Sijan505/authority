import "server-only";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider, { type GoogleProfile } from "next-auth/providers/google";
import { checkAdminCredentials } from "@/lib/admin-password";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { emailConfigured } from "@/lib/email";
import { verifyPassword } from "@/lib/password";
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
    // Members' email + password (components/AuthPanel.tsx). Accounts are made by the sign-up action
    // (app/actions/account-auth.ts) and can only sign in once their email is confirmed.
    CredentialsProvider({
      id: "password",
      name: "Email",
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(credentials, req) {
        const raw = (req.headers ?? {}) as Record<string, string | string[] | undefined>;
        const h = new Headers();
        for (const k of ["x-forwarded-for", "x-real-ip"]) {
          const v = raw[k];
          if (v) h.set(k, Array.isArray(v) ? v[0] : v);
        }
        const email = (credentials?.email ?? "").trim().toLowerCase().slice(0, 254);
        const password = (credentials?.password ?? "").slice(0, 200);
        if (!email || !password) return null;
        // Per IP and per account, so neither guessing many passwords nor many accounts works.
        if (!(await rateLimit(`password-login:${ipFromHeaders(h)}`, 10, 15 * 60))) throw new Error("rate");
        if (!(await rateLimit(`password-login:${email}`, 10, 60 * 60))) throw new Error("rate");

        const user = await db.user.findUnique({ where: { email }, omit: { passwordHash: false } });
        if (!(await verifyPassword(password, user?.passwordHash)) || !user) return null;
        if (user.status === "SUSPENDED") throw new Error("suspended");
        // Confirmation is required once email can be sent; accounts made before that are asked then.
        if (!user.emailVerifiedAt && emailConfigured()) throw new Error("unverified");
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
      if (account?.provider === "admin-login" || account?.provider === "password") return true; // checked in authorize()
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
            data: { email, googleId: account.providerAccountId, name: google.name, image: google.picture, role, emailVerifiedAt: new Date() },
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
        data: {
          googleId: account.providerAccountId,
          image: google.picture,
          role,
          // Google has confirmed the email. A password set by someone who never confirmed it
          // (it could be anyone who typed this address) is dropped, so it can't get into the account.
          emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
          ...(existing.emailVerifiedAt ? {} : { passwordHash: null }),
        },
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
