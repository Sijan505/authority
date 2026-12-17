/**
 * "A new member joined AUTHORITY" notifications, end to end against the LOCAL development database
 * (.env → localhost). The real server actions, queue and recipient rules run; only the signed-in
 * session, page revalidation, background jobs and the push service itself are stand-ins (no real
 * phone is reached). Skipped when no local database is reachable.
 *
 * Covers: activating a member sends one notification that opens Members; the new member, a guest,
 * a member who turned the toggle off and a member who joined later get nothing; re-activating the
 * same member sends nothing; joins within 10 minutes are grouped; retries, failures and removed
 * devices are logged; the admin's test goes to the admin's devices only.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

process.loadEnvFile?.(".env");
const LOCAL = /@localhost[:/]/.test(process.env.DATABASE_URL ?? "");
// Push "configured" for the test; the push service itself is the mock below.
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "test-public";
process.env.VAPID_PRIVATE_KEY = "test-private";

type Sent = { endpoint: string; payload: { title: string; body: string; url: string; kind: string; tag: string } };
const sent: Sent[] = [];
/** Per endpoint: status codes to fail with, in order, before succeeding. 0 means "always fail with 503". */
const failures = new Map<string, number[] | 0>();
const attempts = new Map<string, number>();

vi.mock("web-push", () => ({
  default: {
    setVapidDetails: () => {},
    sendNotification: async (sub: { endpoint: string }, payload: string) => {
      attempts.set(sub.endpoint, (attempts.get(sub.endpoint) ?? 0) + 1);
      const plan = failures.get(sub.endpoint);
      if (plan === 0) throw Object.assign(new Error("unavailable"), { statusCode: 503, body: "Service Unavailable" });
      if (plan?.length) throw Object.assign(new Error("push failed"), { statusCode: plan.shift(), body: "push failed" });
      sent.push({ endpoint: sub.endpoint, payload: JSON.parse(payload) });
      return { statusCode: 201 };
    },
  },
}));

let signedIn = "";
vi.mock("next-auth", () => ({ getServerSession: async () => (signedIn ? { user: { id: signedIn } } : null) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
// Background jobs are not run by themselves here: the tests run the queue at chosen moments.
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => true, clientIp: async () => "test" }));

const TAG = `jtest-${Date.now()}`;
const DAY = 86_400_000;
const MIN = 60_000;
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const endpoint = (key: string) => `https://push.example/${TAG}/${key}`;
const nextYear = new Date(Date.now() + 365 * DAY).toISOString().slice(0, 10);

describe.skipIf(!LOCAL)("New member notifications (local database)", async () => {
  const { db } = await import("@/lib/db");
  const { processJoinNotices } = await import("@/lib/join-notice");
  const { adminSetMembership } = await import("@/app/actions/admin-members");
  const { setNotifyNewMembers, sendTestJoinNoticeAction } = await import("@/app/actions/join-notice");

  const ids: Record<string, string> = {};
  let field = "";
  // Later than anything already in the local database, so earlier sends never hold these back.
  const T0 = new Date(Date.now() + 2 * DAY);
  const at = (minutes: number) => new Date(T0.getTime() + minutes * MIN);

  /** kind: "member" (membership running), "admin", "guest" (signed in, no membership), "joiner" (to be activated). */
  async function person(key: string, kind: "member" | "admin" | "guest" | "joiner", o: { joinedAt?: Date; notify?: boolean } = {}) {
    const u = await db.user.create({
      data: {
        email: `${key}-${TAG}@member.invalid`,
        name: `${key} ${TAG}`,
        city: "Pokhara",
        role: kind === "admin" ? "ADMIN" : "MEMBER",
        fieldId: kind === "admin" ? null : field,
        onboardedAt: new Date(Date.now() - 30 * DAY),
        joinedAt: kind === "member" ? (o.joinedAt ?? new Date(Date.now() - 20 * DAY)) : null,
        notifyNewMembers: o.notify ?? true,
        // Their device is already registered (signed in before), so we can check it gets nothing.
        pushSubscriptions: { create: { endpoint: endpoint(key), p256dh: "p", auth: "a" } },
      },
    });
    if (kind === "member") {
      await db.subscription.create({
        data: { userId: u.id, package: "PRO", status: "ACTIVE", billingCycle: "YEARLY", startsAt: new Date(Date.now() - 20 * DAY), expiresAt: new Date(Date.now() + 300 * DAY) },
      });
    }
    ids[key] = u.id;
  }

  async function activate(key: string) {
    signedIn = ids.admin;
    const r = await adminSetMembership({}, form({ userId: ids[key], mode: "set", until: nextYear }));
    expect(r.ok, r.message).toBe(true);
  }
  const reached = (key: string) => sent.filter((s) => s.endpoint === endpoint(key));
  const mine = () => sent.filter((s) => s.endpoint.includes(TAG));

  /** Only these tests date sends days ahead (T0): clears them, and any left by an interrupted run. */
  const clearTestBatches = () => db.joinNoticeBatch.deleteMany({ where: { createdAt: { gt: new Date(Date.now() + DAY) } } });

  beforeAll(async () => {
    await clearTestBatches();
    field = (await db.field.create({ data: { slug: TAG, name: "Test field", position: 999 } })).id;
    await person("admin", "admin");
    await person("old", "member");
    await person("muted", "member", { notify: false });
    await person("guest", "guest");
    // Joined after the news it would be told about (a later joinedAt than the event).
    await person("late", "member", { joinedAt: new Date(Date.now() + DAY) });
    for (const k of ["newA", "newB", "newC", "newD"]) await person(k, "joiner");
  });

  beforeEach(() => {
    sent.length = 0;
    attempts.clear();
    failures.clear();
  });

  afterAll(async () => {
    const users = Object.values(ids);
    await clearTestBatches();
    await db.joinNoticeBatch.deleteMany({ where: { testById: { in: users } } });
    await db.groupMessage.deleteMany({ where: { userId: { in: users } } });
    await db.auditLog.deleteMany({ where: { OR: [{ actorId: { in: users } }, { targetId: { in: users } }] } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.field.deleteMany({ where: { id: field } });
  });

  it("activating a member queues one event, sent in the background (not in the activation)", async () => {
    await activate("newA");
    const event = await db.memberJoinEvent.findUniqueOrThrow({ where: { userId: ids.newA } });
    expect(event.batchId).toBeNull(); // queued, nothing sent during the activation itself
    expect(mine()).toHaveLength(0);
  });

  it("sends one notification that opens Members, without the member's details", async () => {
    const batch = await processJoinNotices({ now: T0 });
    expect(batch?.memberCount).toBe(1);
    expect(reached("admin")).toHaveLength(1);
    expect(reached("old")).toHaveLength(1);
    const p = reached("admin")[0].payload;
    expect(p.title).toBe("New member joined AUTHORITY");
    expect(p.body).toBe("A new member has joined.");
    expect(p.url).toBe("/app/members");
    expect(JSON.stringify(p)).not.toMatch(new RegExp(`newA|Pokhara|${TAG}`));
  });

  it("re-activating the same member sends nothing again", async () => {
    signedIn = ids.admin;
    expect((await adminSetMembership({}, form({ userId: ids.newA, mode: "end" }))).ok).toBe(true);
    await activate("newA");
    expect(await db.memberJoinEvent.count({ where: { userId: ids.newA } })).toBe(1);
    expect((await db.memberJoinEvent.findUniqueOrThrow({ where: { userId: ids.newA } })).batchId).not.toBeNull();
    expect(await processJoinNotices({ now: at(30) })).toBeNull();
    expect(mine()).toHaveLength(0);
  });

  it("groups joins within 10 minutes into one message", async () => {
    // A fresh send at T0+31 opens a new window.
    await activate("newB");
    const first = await processJoinNotices({ now: at(31) });
    expect(first?.memberCount).toBe(1);
    sent.length = 0;
    await activate("newC");
    await activate("newD");
    expect(await processJoinNotices({ now: at(36) })).toBeNull(); // inside the window: waits
    expect(mine()).toHaveLength(0);
    const grouped = await processJoinNotices({ now: at(42) });
    expect(grouped?.memberCount).toBe(2);
    expect(reached("admin")).toHaveLength(1);
    expect(reached("admin")[0].payload.title).toBe("2 new members joined AUTHORITY");
    expect(reached("newB")).toHaveLength(1); // newB joined before them, so is told
    expect(reached("newC")).toHaveLength(0);
    expect(reached("newD")).toHaveLength(0);
  });

  it("only members and admins with the toggle on, who joined before, are reached", async () => {
    // Every batch so far: the guest, the muted member and the later joiner were never reached.
    const all = await db.memberJoinEvent.findMany({ where: { userId: { in: [ids.newA, ids.newB, ids.newC, ids.newD] } }, select: { batchId: true } });
    expect(all.every((e) => e.batchId)).toBe(true);
    // Run a fresh one and look at everyone.
    await db.memberJoinEvent.updateMany({ where: { userId: ids.newD }, data: { batchId: null } });
    const b = await processJoinNotices({ now: at(60) });
    expect(b?.memberCount).toBe(1);
    expect(reached("admin")).toHaveLength(1);
    expect(reached("old")).toHaveLength(1);
    expect(reached("newD")).toHaveLength(0); // not about themselves
    expect(reached("guest")).toHaveLength(0); // signed in, not a member
    expect(reached("muted")).toHaveLength(0); // toggle off
    expect(reached("late")).toHaveLength(0); // joined after the event
  });

  it("the Account toggle turns it off and on; guests can't use it", async () => {
    signedIn = ids.old;
    expect((await setNotifyNewMembers(false)).ok).toBe(true);
    await db.memberJoinEvent.updateMany({ where: { userId: ids.newD }, data: { batchId: null } });
    await processJoinNotices({ now: at(80) });
    expect(reached("old")).toHaveLength(0);
    expect(reached("admin")).toHaveLength(1);
    expect((await setNotifyNewMembers(true)).ok).toBe(true);
    signedIn = ids.guest;
    expect((await setNotifyNewMembers(true)).ok).toBeFalsy();
  });

  it("retries failed sends up to 3 times, logs failures, and forgets devices that are gone", async () => {
    failures.set(endpoint("admin"), [500, 502]); // fails twice, then works
    failures.set(endpoint("old"), 0); // never works
    failures.set(endpoint("newB"), [410]); // the device unsubscribed
    await db.memberJoinEvent.updateMany({ where: { userId: ids.newD }, data: { batchId: null } });
    const b = await processJoinNotices({ now: at(100), retryDelayMs: 1 });
    expect(attempts.get(endpoint("admin"))).toBe(3);
    expect(reached("admin")).toHaveLength(1);
    expect(attempts.get(endpoint("old"))).toBe(4); // first try + 3 retries
    expect(attempts.get(endpoint("newB"))).toBe(1); // gone: not retried
    expect(await db.pushSubscription.count({ where: { endpoint: endpoint("newB") } })).toBe(0);
    expect(b?.failures).toBeGreaterThanOrEqual(2);
    expect(b?.failureNote).toMatch(/503/);
    expect(b?.status).toBe("sent");
  });

  it("the admin's test notification goes to the admin's own devices only, and is logged", async () => {
    signedIn = ids.admin;
    const r = await sendTestJoinNoticeAction();
    expect(r.ok).toBe(true);
    expect(r.message).toBe("Test notification sent to your device.");
    expect(mine().map((s) => s.endpoint)).toEqual([endpoint("admin")]);
    const log = await db.joinNoticeBatch.findFirstOrThrow({ where: { testById: ids.admin } });
    expect(log).toMatchObject({ test: true, devices: 1, failures: 0, status: "sent" });
    // Members can't send it.
    signedIn = ids.old;
    expect((await sendTestJoinNoticeAction()).ok).toBeFalsy();
  });
});
