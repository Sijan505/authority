// End-to-end check that members never see messages from before they joined.
//
//   npx tsx --env-file=.env scripts/check-message-visibility.ts [http://localhost:3000]
//   ... --keep <file>   keep the test members afterwards (for trying them in a browser) and write
//                       their usernames and codes to <file>
//   ... --cleanup       only delete test members left behind by --keep
//
// Local development only: it refuses any database or server that is not on localhost. It creates
// three throwaway members (names start "zz-check-"), posts messages, photos and notifications on
// both sides of their join dates, signs in as each over HTTP like the app does, and checks the
// pages and APIs. Everything it created is deleted at the end, pass or fail.

import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const args = process.argv.slice(2);
const BASE = args.find((a) => a.startsWith("http")) ?? "http://localhost:3000";
const KEEP_FILE = args.includes("--keep") ? args[args.indexOf("--keep") + 1] : null;
const CLEANUP_ONLY = args.includes("--cleanup");
const DB_URL = process.env.DATABASE_URL ?? "";
const isLocal = (u: string) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(u.replace(/^postgres(ql)?:/, "http:")).hostname);
if (!isLocal(DB_URL) || !isLocal(BASE)) {
  console.error("Refusing to run: DATABASE_URL and the server must both be on localhost.");
  process.exit(2);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB_URL }) });
const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const hashCode = async (code: string) => {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${(await scrypt(code.toUpperCase().replace(/[\s-]/g, ""), salt, 64)).toString("hex")}`;
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const now = Date.now();
const at = (msAgo: number) => new Date(now - msAgo);
const tag = randomBytes(3).toString("hex");
const token = (name: string) => `${name}-${tag}`;
const jpeg = Buffer.from("ffd8ffe000104a46494600010100000100010000ffd9", "hex"); // a tiny placeholder image

let failures = 0;
const ids: Record<string, string> = {};
function check(ok: boolean, what: string) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) failures++;
}

/** Signs in with the member-code provider over HTTP and returns the session cookie header. */
async function signIn(username: string, code: string) {
  const jar = new Map<string, string>();
  const keep = (res: Response) => {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
  };
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  keep(csrfRes);
  const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };
  const res = await fetch(`${BASE}/api/auth/callback/member-code`, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookie() },
    body: new URLSearchParams({ csrfToken, username, code, json: "true" }),
  });
  keep(res);
  if (![...jar.keys()].some((k) => k.includes("session-token"))) throw new Error(`Sign-in failed for ${username} (${res.status})`);
  return cookie();
}

const get = async (cookie: string, path: string) => {
  const res = await fetch(`${BASE}${path}`, { headers: { Cookie: cookie }, redirect: "manual" });
  return { status: res.status, text: await res.text() };
};

async function main() {
  if (CLEANUP_ONLY) {
    const gone = await db.user.deleteMany({ where: { username: { startsWith: "zz-check-" }, email: { endsWith: "@check.invalid" } } });
    console.log(`Deleted ${gone.count} test member(s).`);
    await db.$disconnect();
    return;
  }
  const field = await db.field.findFirstOrThrow({ orderBy: { position: "asc" } });

  // Three members: one who has been here a while, one who joined an hour ago, and one who first
  // joined a month ago, lapsed, and came back an hour ago (a fresh joinedAt).
  const people = [
    { key: "veteran", created: at(40 * DAY), joined: at(30 * DAY) },
    { key: "newbie", created: at(2 * HOUR), joined: at(1 * HOUR) },
    { key: "returner", created: at(60 * DAY), joined: at(1 * HOUR) },
  ] as const;
  const codes = new Map<string, string>();
  for (const p of people) {
    const username = `zz-check-${p.key}-${tag}`;
    const code = randomBytes(6).toString("hex").toUpperCase();
    codes.set(p.key, code);
    const u = await db.user.create({
      data: {
        email: `${username}@check.invalid`,
        username,
        accessCodeHash: await hashCode(code),
        name: `Check ${p.key}`,
        fieldId: field.id,
        onboardedAt: p.created,
        createdAt: p.created,
        joinedAt: p.joined,
        subscriptions: { create: { package: "PRO", billingCycle: "MONTHLY", status: "ACTIVE", startsAt: p.joined, expiresAt: new Date(now + 20 * DAY) } },
      },
    });
    ids[p.key] = u.id;
  }
  const { veteran, newbie, returner } = ids;

  try {
    await db.connection.create({ data: { requesterId: veteran, addresseeId: newbie, status: "ACCEPTED", respondedAt: at(30 * 60_000) } });

    const oldGroup = await db.groupMessage.create({
      data: { userId: veteran, body: token("GROUP-OLD"), createdAt: at(2 * DAY), photo: { create: { data: jpeg, dataSmall: jpeg, width: 1, height: 1 } } },
      include: { photo: true },
    });
    const newGroup = await db.groupMessage.create({
      data: { userId: veteran, body: token("GROUP-NEW"), createdAt: at(10 * 60_000), photo: { create: { data: jpeg, dataSmall: jpeg, width: 1, height: 1 } } },
      include: { photo: true },
    });
    await db.groupMessage.create({ data: { userId: returner, body: token("RETURNER-OWN-OLD"), createdAt: at(20 * DAY) } });

    const oldDm = await db.message.create({
      data: { senderId: veteran, recipientId: newbie, body: token("DM-OLD"), createdAt: at(2 * DAY), photo: { create: { data: jpeg, dataSmall: jpeg, width: 1, height: 1 } } },
      include: { photo: true },
    });
    await db.message.create({ data: { senderId: veteran, recipientId: newbie, body: token("DM-NEW"), createdAt: at(5 * 60_000) } });

    await db.notification.create({ data: { userId: newbie, type: "message", text: token("NOTICE-OLD"), link: "/app", createdAt: at(2 * DAY) } });
    await db.notification.create({ data: { userId: newbie, type: "message", text: token("NOTICE-NEW"), link: "/app", createdAt: at(5 * 60_000) } });

    // ---- The new member, over HTTP ----
    const nb = await signIn(`zz-check-newbie-${tag}`, codes.get("newbie")!);

    const group = await get(nb, "/app/messages/group");
    check(group.status === 200, `newbie: group chat loads (${group.status})`);
    check(group.text.includes(token("GROUP-NEW")), "newbie: group shows a message sent after they joined");
    check(!group.text.includes(token("GROUP-OLD")), "newbie: group hides a message sent before they joined");

    const inbox = await get(nb, "/app/messages");
    check(inbox.status === 200, `newbie: Connect inbox loads (${inbox.status})`);
    check(!inbox.text.includes(token("DM-OLD")) && !inbox.text.includes(token("GROUP-OLD")), "newbie: inbox previews hold nothing from before they joined");

    const thread = await get(nb, `/app/messages/${veteran}`);
    check(thread.status === 200, `newbie: private chat loads (${thread.status})`);
    check(thread.text.includes(token("DM-NEW")), "newbie: private chat shows the new message");
    check(!thread.text.includes(token("DM-OLD")), "newbie: private chat hides the message from before they joined");

    const notices = await get(nb, "/app/notifications");
    check(notices.text.includes(token("NOTICE-NEW")), "newbie: notifications show the new notice");
    check(!notices.text.includes(token("NOTICE-OLD")), "newbie: notifications hide the notice from before they joined");

    // Photos are fetched straight from the API, as the app does.
    const oldGroupPhoto = await get(nb, `/api/message-photo/group/${oldGroup.photo!.id}`);
    const newGroupPhoto = await get(nb, `/api/message-photo/group/${newGroup.photo!.id}`);
    const oldDmPhoto = await get(nb, `/api/message-photo/dm/${oldDm.photo!.id}`);
    check(oldGroupPhoto.status === 404, `newbie: API refuses an old group photo (${oldGroupPhoto.status})`);
    check(newGroupPhoto.status === 200, `newbie: API serves a new group photo (${newGroupPhoto.status})`);
    check(oldDmPhoto.status === 404, `newbie: API refuses an old private photo (${oldDmPhoto.status})`);

    // The badge API counts only what they can see. Opening the group above cleared its count, so
    // post one more after that and expect exactly it, plus the unread private message.
    await db.groupMessage.create({ data: { userId: veteran, body: token("GROUP-LATER"), createdAt: new Date() } });
    // Notifications were marked read when the page opened; add one unread notice from before joining.
    await db.notification.create({ data: { userId: newbie, type: "message", text: token("NOTICE-OLD-2"), link: "/app", createdAt: at(3 * DAY) } });
    const badges = JSON.parse((await get(nb, "/api/app/badges")).text) as { messages: number; notifications: number };
    const otherGroupSinceRead = await db.groupMessage.count({
      where: { userId: { not: newbie }, removedAt: null, createdAt: { gt: (await db.user.findUniqueOrThrow({ where: { id: newbie } })).groupReadAt! } },
    });
    check(badges.messages === otherGroupSinceRead, `newbie: badge API counts ${badges.messages} unread, expected ${otherGroupSinceRead} (private chat was read; group has new posts)`);
    check(badges.notifications === 0, `newbie: badge API ignores an unread notice from before they joined (${badges.notifications})`);

    // ---- The member who came back ----
    const rt = await signIn(`zz-check-returner-${tag}`, codes.get("returner")!);
    const rtGroup = await get(rt, "/app/messages/group");
    check(rtGroup.status === 200, `returner: group chat loads (${rtGroup.status})`);
    check(!rtGroup.text.includes(token("RETURNER-OWN-OLD")), "returner: their own messages from before rejoining stay hidden");
    check(!rtGroup.text.includes(token("GROUP-OLD")), "returner: others' messages from before rejoining stay hidden");
    check(rtGroup.text.includes(token("GROUP-NEW")), "returner: messages since rejoining show");

    // ---- Control: the long-standing member still sees the older message ----
    const vt = await signIn(`zz-check-veteran-${tag}`, codes.get("veteran")!);
    const vtGroup = await get(vt, "/app/messages/group");
    check(vtGroup.text.includes(token("GROUP-OLD")) && vtGroup.text.includes(token("GROUP-NEW")), "veteran: sees both older and newer group messages");
    check((await get(vt, `/api/message-photo/group/${oldGroup.photo!.id}`)).status === 200, "veteran: API serves the older group photo");
  } finally {
    if (KEEP_FILE) {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(KEEP_FILE, people.map((p) => `${p.key} zz-check-${p.key}-${tag} ${codes.get(p.key)}`).join("\n") + "\n");
      console.log(`Kept the test members; sign-in details in ${KEEP_FILE}. Remove them with --cleanup.`);
      Object.keys(ids).forEach((k) => delete ids[k]);
    }
    // Deleting the users removes their messages, photos, notifications, connections and memberships.
    await db.user.deleteMany({ where: { id: { in: Object.values(ids) } } });
    await db.$disconnect();
  }

  console.log(failures ? `\n${failures} check(s) failed.` : "\nAll checks passed.");
  process.exit(failures ? 1 : 0);
}

main().catch(async (err) => {
  console.error(err);
  await db.user.deleteMany({ where: { id: { in: Object.values(ids) } } }).catch(() => {});
  process.exit(1);
});
