import "server-only";
import { randomInt, scrypt as scryptCb, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// App sign-in: a username and a code, both given to the member by an admin (Admin → Members).
// The code is stored only as "scrypt$<salt hex>$<hash hex>" (the same scheme as the admin
// password, lib/admin-password.ts), so nobody, admins included, can read it back.

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const KEYLEN = 64;

export const USERNAME_RE = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])$/;
export const CODE_MIN = 6;
export const CODE_MAX = 40;

/** Usernames are case-insensitive: "Sita.Rai " signs in as "sita.rai". */
export const normalizeUsername = (raw: string) => raw.trim().toLowerCase();

/** Codes ignore case, spaces and dashes, so "k7qm 4txp" matches "K7QM-4TXP". */
export const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[\s-]/g, "");

// No 0/O, 1/I/L: easy to read out over the phone or copy from a message.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** A fresh code like "K7QM-4TXP" (8 characters, about 40 bits). */
export function generateCode() {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

export async function hashCode(code: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(normalizeCode(code), salt, KEYLEN);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

// Checked against when there is no such username, so a wrong username takes as long as a wrong code.
const DUMMY = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function verifyCode(code: string, stored: string | null | undefined) {
  const [scheme, saltHex, hashHex] = (stored ?? DUMMY).split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const actual = await scrypt(normalizeCode(code), Buffer.from(saltHex, "hex"), KEYLEN);
  const expected = Buffer.from(hashHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected) && !!stored;
}
