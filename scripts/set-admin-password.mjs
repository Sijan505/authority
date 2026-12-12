// Sets the admins' usernames and codes on Vercel (production), as ADMIN_LOGINS.
// Usage:  node scripts/set-admin-password.mjs <username> <code> [<username> <code> ...]
//   or:   npm run admin:password -- <username> <code> [<username> <code> ...]
// Only a scrypt hash of each code is sent to Vercel; list every admin each time (it replaces the
// whole list). Each admin signs in as their own admin-only account (lib/auth.ts). Redeploy afterwards.
import { randomBytes, scryptSync } from "node:crypto";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
if (args.length < 2 || args.length % 2 !== 0) {
  console.error("Usage: npm run admin:password -- <username> <code> [<username> <code> ...]");
  process.exit(1);
}

const pairs = [];
for (let i = 0; i < args.length; i += 2) {
  const username = args[i].trim().toLowerCase();
  const code = args[i + 1];
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    console.error(`"${args[i]}": use 3-30 letters, numbers, dots, dashes or underscores.`);
    process.exit(1);
  }
  if (code.length < 12) {
    console.error(`The code for ${username} needs at least 12 characters.`);
    process.exit(1);
  }
  const salt = randomBytes(16);
  pairs.push(`${username}:scrypt$${salt.toString("hex")}$${scryptSync(code, salt, 64).toString("hex")}`);
}

const r = spawnSync("vercel", ["env", "add", "ADMIN_LOGINS", "production", "--force", "--yes", "--sensitive"], {
  input: pairs.join(","), // stdin, no trailing newline or BOM
  encoding: "utf8",
  shell: process.platform === "win32",
});
if (r.status !== 0) {
  console.error(`Failed to set ADMIN_LOGINS:\n${r.stderr || r.stdout}`);
  process.exit(1);
}
console.log(`Set ADMIN_LOGINS on Vercel (production) for ${pairs.length} admin(s). Redeploy to use it.`);
