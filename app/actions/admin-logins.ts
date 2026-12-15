"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/access";
import { CODE_MAX, CODE_MIN, USERNAME_RE, generateCode, hashCode, normalizeCode, normalizeUsername } from "@/lib/access-code";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/mail";
import { fieldErrors, type ActionState } from "@/lib/validation";

// Admin → Members: the username and code each member signs in to the app with. The code is
// shown to the admin once, right after it is set, to pass on to the member; only its hash is kept.

export type LoginState = ActionState & {
  login?: { userId: string; name: string; username: string; code: string; emailedTo?: string; emailFailed?: boolean };
};

const LIMIT = { max: 120, windowSeconds: 600 };

const username = z
  .string()
  .transform(normalizeUsername)
  .pipe(z.string().regex(USERNAME_RE, "3–30 characters: letters, numbers, dots, dashes or underscores, starting and ending with a letter or number."));
// Blank means "make one up"; a typed code needs at least CODE_MIN letters or numbers.
const code = z
  .string()
  .trim()
  .max(CODE_MAX)
  .refine((v) => v === "" || normalizeCode(v).length >= CODE_MIN, `At least ${CODE_MIN} letters or numbers, or leave it blank for a new one.`)
  .refine((v) => /^[A-Za-z0-9\s-]*$/.test(v), "Letters, numbers and dashes only.");

// Optional: where the welcome email with the username and code goes.
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .refine((v) => v === "" || z.email().safeParse(v).success, "Please enter a valid email address, or leave it blank.");

const realEmail = (e: string) => (e.endsWith(".invalid") ? null : e);

/** The popup text: what was done, and whether the welcome email went. */
function loginResult(done: string, username: string, mailed: { emailedTo?: string; emailFailed?: boolean }) {
  if (mailed.emailFailed) return { warning: true, message: `${done} for @${username}, but the welcome email could not be sent. Share the code yourself.` };
  if (mailed.emailedTo) return { message: `${done} for @${username}. Welcome email sent to ${mailed.emailedTo}.` };
  return { message: `${done} for @${username}.` };
}

/** Emails the login to the member when there is an address and the admin left "Email it" ticked. */
async function mailLogin(to: string | null, send: boolean, login: { name: string; username: string; code: string }) {
  if (!to || !send) return {};
  const ok = await sendWelcomeEmail(to, login);
  return ok ? { emailedTo: to } : { emailFailed: true };
}

const taken = (err: unknown) => (err as { code?: string }).code === "P2002";
const TAKEN = { errors: { username: "That username is already taken." } };
const EMAIL_TAKEN = { errors: { email: "Another account already uses this email." }, message: "Please check the highlighted fields." };

function refresh(userId?: string) {
  revalidatePath("/admin/members");
  if (userId) revalidatePath(`/admin/members/${userId}`);
}

/** A new member account that signs in with a username and code. */
export async function adminCreateLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  return runAction("admin", LIMIT, async (): Promise<LoginState> => {
    const admin = await assertAdmin();
    const parsed = z
      .object({ name: z.string().trim().min(1, "Please enter the member's name.").max(120), username, code, email })
      .safeParse({ name: formData.get("name") ?? "", username: formData.get("username") ?? "", code: formData.get("code") ?? "", email: formData.get("email") ?? "" });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
    const v = parsed.data;
    const plain = v.code || generateCode();
    if (v.email && (await db.user.findUnique({ where: { email: v.email }, select: { id: true } }))) return EMAIL_TAKEN;

    let user;
    try {
      user = await db.user.create({
        // Every account needs a unique email; without one, a reserved, undeliverable one.
        data: { name: v.name, username: v.username, email: v.email || `${v.username}@member.invalid`, accessCodeHash: await hashCode(plain) },
      });
    } catch (err) {
      if (taken(err)) return v.email && (err as { meta?: { target?: unknown } }).meta?.target?.toString().includes("email") ? EMAIL_TAKEN : TAKEN;
      throw err;
    }
    await audit(db, { actorId: admin.user.id, action: "member.create_login", targetType: "user", targetId: user.id, details: { username: v.username } });
    refresh(user.id);
    const login = { userId: user.id, name: v.name, username: v.username, code: plain };
    const mailed = await mailLogin(v.email || null, formData.get("sendEmail") === "on", login);
    return { ok: true, ...loginResult("Login created", v.username, mailed), login: { ...login, ...mailed } };
  });
}

/** Gives an existing member a username, changes it, or issues a new code (the old one stops working). */
export async function adminSetLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  return runAction("admin", LIMIT, async (): Promise<LoginState> => {
    const admin = await assertAdmin();
    const parsed = z
      .object({ userId: z.string().trim().min(1).max(40), username, code, email })
      .safeParse({ userId: formData.get("userId") ?? "", username: formData.get("username") ?? "", code: formData.get("code") ?? "", email: formData.get("email") ?? "" });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
    const v = parsed.data;
    const user = await db.user.findUnique({ where: { id: v.userId }, select: { id: true, name: true, username: true, email: true } });
    if (!user) return { message: "Member not found." };
    const plain = v.code || generateCode();
    // A typed email replaces the one on file; blank keeps it.
    const newEmail = v.email && v.email !== user.email ? v.email : null;
    if (newEmail && (await db.user.findUnique({ where: { email: newEmail }, select: { id: true } }))) return EMAIL_TAKEN;

    try {
      await db.user.update({
        where: { id: user.id },
        data: { username: v.username, accessCodeHash: await hashCode(plain), ...(newEmail ? { email: newEmail } : {}) },
      });
    } catch (err) {
      if (taken(err)) return TAKEN;
      throw err;
    }
    await audit(db, {
      actorId: admin.user.id,
      action: user.username ? "member.reset_code" : "member.create_login",
      targetType: "user",
      targetId: user.id,
      details: { username: { from: user.username, to: v.username } },
    });
    refresh(user.id);
    const login = { userId: user.id, name: user.name ?? "", username: v.username, code: plain };
    const mailed = await mailLogin(newEmail ?? realEmail(user.email), formData.get("sendEmail") === "on", login);
    const done = user.username ? "New code set (the old one no longer works)" : "Login created";
    return { ok: true, ...loginResult(done, v.username, mailed), login: { ...login, ...mailed } };
  });
}

/** Takes the app login away: the username is freed and the code stops working. */
export async function adminRemoveLogin(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const userId = String(formData.get("userId") ?? "");
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, username: true } });
    if (!user) return { message: "Member not found." };
    await db.user.update({ where: { id: user.id }, data: { username: null, accessCodeHash: null } });
    await audit(db, { actorId: admin.user.id, action: "member.remove_login", targetType: "user", targetId: user.id, details: { username: user.username } });
    refresh(user.id);
    return { ok: true, message: `App login removed${user.username ? ` for @${user.username}` : ""}.` };
  });
}
