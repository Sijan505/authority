import "server-only";
import { scryptSync, timingSafeEqual } from "node:crypto";

// Admin sign-in: each admin has a username and a code. The codes are never stored: ADMIN_LOGINS
// holds "username:scrypt$<salt hex>$<hash hex>" pairs separated by commas (made by
// scripts/set-admin-password.mjs). The older single ADMIN_USERNAME + ADMIN_PASSWORD_HASH still works.
// Each admin username gets its own admin-only account (lib/auth.ts), which is never a member.

const KEYLEN = 64;

type AdminLogin = { username: string; hash: string };

export function adminLogins(): AdminLogin[] {
  const list = (process.env.ADMIN_LOGINS ?? "")
    .split(",")
    .map((pair) => {
      const i = pair.indexOf(":");
      return { username: pair.slice(0, i).trim().toLowerCase(), hash: pair.slice(i + 1).trim() };
    })
    .filter((l) => l.username && l.hash);
  const single = (process.env.ADMIN_USERNAME ?? "").trim().toLowerCase();
  if (single && process.env.ADMIN_PASSWORD_HASH && !list.some((l) => l.username === single)) {
    list.push({ username: single, hash: process.env.ADMIN_PASSWORD_HASH.trim() });
  }
  return list;
}

export function adminLoginConfigured() {
  return adminLogins().length > 0;
}

export function isAdminUsername(username: string) {
  const name = username.trim().toLowerCase();
  return adminLogins().some((l) => l.username === name);
}

function safeEqual(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * The admin username whose code matches, or null. Checks every admin's code, so how long it
 * takes reveals nothing about which usernames exist.
 */
export function checkAdminCredentials(username: string, password: string): string | null {
  const name = username.trim().toLowerCase();
  let match: string | null = null;
  for (const l of adminLogins()) {
    const [scheme, saltHex, hashHex] = l.hash.split("$");
    if (scheme !== "scrypt" || !saltHex || !hashHex) continue;
    const passOk = safeEqual(scryptSync(password, Buffer.from(saltHex, "hex"), KEYLEN), Buffer.from(hashHex, "hex"));
    if (passOk && l.username === name) match = l.username;
  }
  return match;
}
