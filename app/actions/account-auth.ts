"use server";

import { z } from "zod";
import { copy } from "@/content/copy";
import { runAction } from "@/lib/action";
import { db } from "@/lib/db";
import { brandedEmail, emailConfigured, sendEmail } from "@/lib/email";
import { PASSWORD_MAX, PASSWORD_MIN, consumeToken, hashPassword, issueToken } from "@/lib/password";
import { siteUrl } from "@/lib/site-url";
import type { ActionState } from "@/lib/validation";

const t = copy.auth;
const e = t.errors;

const email = z.string().trim().toLowerCase().max(254).email(e.emailInvalid);
const password = z.string().min(PASSWORD_MIN, e.passwordShort).max(PASSWORD_MAX);

const fieldErrors = (err: z.ZodError) => Object.fromEntries(err.issues.map((i) => [String(i.path[0]), i.message]));

async function mail(to: string, which: keyof typeof t.emails, url: string) {
  const m = t.emails[which];
  return sendEmail(to, m.subject, brandedEmail({ heading: m.heading, body: m.body, button: m.button, url, footnote: m.footnote }));
}

/**
 * Join with email and password. The account can't sign in until the link in the email is opened.
 * The answer is the same whether or not the email already has an account (so the form can't be
 * used to find out who is a member); an existing member gets a "you already have an account" note.
 */
export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("signup", { max: 5, windowSeconds: 3600 }, async () => {
    const parsed = z
      .object({ name: z.string().trim().min(1, e.name).max(120), email, password })
      .safeParse({ name: formData.get("name"), email: formData.get("email"), password: formData.get("password") });
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };
    const { name, email: addr } = parsed.data;

    const existing = await db.user.findUnique({ where: { email: addr }, select: { id: true, emailVerifiedAt: true, status: true } });

    // Until email is set up there is no confirmation link: the account works at once (lib/auth.ts
    // lets unconfirmed accounts in only then). An address that already has an account is never
    // overwritten. If the real owner later signs in with Google, a password set by someone else
    // on an unconfirmed account is dropped (lib/auth.ts).
    if (!emailConfigured()) {
      if (existing) return { errors: { email: e.exists } };
      await db.user.create({ data: { email: addr, name, passwordHash: await hashPassword(parsed.data.password) } });
      return { ok: true, message: addr };
    }
    if (existing?.emailVerifiedAt) {
      await mail(addr, "exists", `${siteUrl()}/app`);
      return { ok: true, message: addr };
    }

    // New, or joined before but never confirmed: (re)set the password and send a fresh link.
    const passwordHash = await hashPassword(parsed.data.password);
    const user = existing
      ? await db.user.update({ where: { id: existing.id }, data: { passwordHash, name } })
      : await db.user.create({ data: { email: addr, name, passwordHash } });
    const token = await issueToken(user.id, "verify");
    if (!(await mail(addr, "verify", `${siteUrl()}/auth/verify?token=${token}`))) return { message: e.emailDown };
    return { ok: true, message: addr };
  });
}

/** Sends the confirmation link again, for an account that joined but hasn't confirmed. Same answer either way. */
export async function resendVerification(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("resend-verify", { max: 3, windowSeconds: 3600 }, async () => {
    const parsed = email.safeParse(formData.get("email"));
    if (!parsed.success) return { message: e.emailInvalid };
    const user = await db.user.findUnique({ where: { email: parsed.data }, select: { id: true, emailVerifiedAt: true, status: true } });
    if (user && !user.emailVerifiedAt && user.status !== "SUSPENDED") {
      const token = await issueToken(user.id, "verify");
      await mail(parsed.data, "verify", `${siteUrl()}/auth/verify?token=${token}`);
    }
    return { ok: true, message: t.resent };
  });
}

/** Emails a one-hour reset link if the account exists. Same answer either way. */
export async function requestPasswordReset(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("reset-request", { max: 5, windowSeconds: 3600 }, async () => {
    const parsed = email.safeParse(formData.get("email"));
    if (!parsed.success) return { errors: { email: e.emailInvalid } };
    if (!emailConfigured()) return { message: e.emailDown };
    const user = await db.user.findUnique({ where: { email: parsed.data }, select: { id: true, status: true } });
    if (user && user.status !== "SUSPENDED") {
      const token = await issueToken(user.id, "reset");
      await mail(parsed.data, "reset", `${siteUrl()}/reset-password?token=${token}`);
    }
    return { ok: true, message: parsed.data };
  });
}

/** Sets a new password from a reset link. Opening the link proves the email, so it also confirms it. */
export async function resetPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("reset-password", { max: 10, windowSeconds: 3600 }, async () => {
    const parsed = z
      .object({ token: z.string().min(10).max(100), password, confirm: z.string() })
      .refine((v) => v.password === v.confirm, { message: e.mismatch, path: ["confirm"] })
      .safeParse({ token: formData.get("token"), password: formData.get("password"), confirm: formData.get("confirm") });
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };

    const userId = await consumeToken(parsed.data.token, "reset");
    if (!userId) return { message: t.reset.invalid };
    const passwordHash = await hashPassword(parsed.data.password);
    const user = await db.user.findUnique({ where: { id: userId }, select: { emailVerifiedAt: true } });
    await db.user.update({ where: { id: userId }, data: { passwordHash, emailVerifiedAt: user?.emailVerifiedAt ?? new Date() } });
    // Any other reset links for this account stop working.
    await db.authToken.updateMany({ where: { userId, purpose: "reset", usedAt: null }, data: { usedAt: new Date() } });
    return { ok: true, message: t.reset.done };
  });
}
