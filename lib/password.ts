import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "@/lib/db";

// Member passwords: stored only as "scrypt$<salt hex>$<hash hex>" (the same scheme as the admin
// password, lib/admin-password.ts). One-time links (email confirmation, password reset) store only
// a SHA-256 of the token, so a database leak can't be used to sign in.

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const KEYLEN = 64;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, KEYLEN);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

// Checked against when there is no account, so a wrong email takes as long as a wrong password.
const DUMMY = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function verifyPassword(password: string, stored: string | null | undefined) {
  const [scheme, saltHex, hashHex] = (stored ?? DUMMY).split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), KEYLEN);
  const expected = Buffer.from(hashHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected) && !!stored;
}

export type TokenPurpose = "verify" | "reset";
const LIFETIME: Record<TokenPurpose, number> = { verify: 48 * 3600_000, reset: 3600_000 };

const sha = (token: string) => createHash("sha256").update(token).digest("hex");

/** A fresh one-time token for the link in an email. Older unused tokens for the same purpose stop working. */
export async function issueToken(userId: string, purpose: TokenPurpose) {
  const token = randomBytes(32).toString("base64url");
  await db.$transaction([
    db.authToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } }),
    db.authToken.create({ data: { userId, purpose, tokenHash: sha(token), expiresAt: new Date(Date.now() + LIFETIME[purpose]) } }),
  ]);
  return token;
}

/** The user a valid, unused, unexpired token belongs to, or null. Doesn't use it up. */
export async function peekToken(token: string, purpose: TokenPurpose) {
  if (!token || token.length > 100) return null;
  const row = await db.authToken.findUnique({ where: { tokenHash: sha(token) } });
  if (!row || row.purpose !== purpose || row.usedAt || row.expiresAt < new Date()) return null;
  return row;
}

/** Uses a token up. Returns its user id only if this call was the one that used it (no double use). */
export async function consumeToken(token: string, purpose: TokenPurpose) {
  const row = await peekToken(token, purpose);
  if (!row) return null;
  const { count } = await db.authToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  return count === 1 ? row.userId : null;
}
