/**
 * The automatic renewal reminder (lib/renewal-reminder.ts), against the LOCAL development database
 * (.env → localhost). The real recipient rules and notification code run; only the push service is
 * a stand-in. Skipped when no local database is reachable.
 *
 * Covers: a member whose membership ends within 3 days is told once, in the app and on the phone,
 * with their own "in 2 days" (or 3) and date, and a Renew link; running again sends nothing; members ending
 * later, members who already renewed, and suspended members get nothing; each run that sends is
 * logged for the admin as "auto:3".
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

process.loadEnvFile?.(".env");
const LOCAL = /@localhost[:/]/.test(process.env.DATABASE_URL ?? "");
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "test-public";
process.env.VAPID_PRIVATE_KEY = "test-private";

const sent: { endpoint: string; payload: { title: string; body: string; url: string } }[] = [];
vi.mock("web-push", () => ({
  default: {
    setVapidDetails: () => {},
    sendNotification: async (sub: { endpoint: string }, payload: string) => {
      sent.push({ endpoint: sub.endpoint, payload: JSON.parse(payload) });
      return { statusCode: 201 };
    },
  },
}));

const TAG = `rtest-${Date.now()}`;
const DAY = 86_400_000;
const endpoint = (key: string) => `https://push.example/${TAG}/${key}`;

describe.skipIf(!LOCAL)("Automatic renewal reminder (local database)", async () => {
  const { db } = await import("@/lib/db");
  const { sendRenewalReminders } = await import("@/lib/renewal-reminder");
  const started = new Date();
  const ids: Record<string, string> = {};

  /** A member whose membership ends in `days` days; `renewed` adds a later one after it. */
  async function member(key: string, days: number, o: { renewed?: boolean; suspended?: boolean } = {}) {
    const u = await db.user.create({
      data: {
        email: `${key}-${TAG}@member.invalid`,
        name: `${key} ${TAG}`,
        city: "Pokhara",
        role: "MEMBER",
        status: o.suspended ? "SUSPENDED" : "ACTIVE",
        onboardedAt: new Date(Date.now() - 300 * DAY),
        joinedAt: new Date(Date.now() - 300 * DAY),
        pushSubscriptions: { create: { endpoint: endpoint(key), p256dh: "p", auth: "a" } },
      },
    });
    const sub = (from: number, to: number) => ({
      userId: u.id,
      package: "PRO" as const,
      status: "ACTIVE" as const,
      billingCycle: "YEARLY" as const,
      startsAt: new Date(Date.now() + from * DAY),
      expiresAt: new Date(Date.now() + to * DAY),
    });
    await db.subscription.create({ data: sub(-300, days) });
    if (o.renewed) await db.subscription.create({ data: sub(days, days + 365) });
    ids[key] = u.id;
  }
  const mine = (key: string) => db.notification.findMany({ where: { userId: ids[key] } });
  const pushed = (key: string) => sent.filter((s) => s.endpoint === endpoint(key));

  beforeAll(async () => {
    await member("due", 2.5);
    await member("later", 10);
    await member("renewed", 2, { renewed: true });
    await member("suspended", 1, { suspended: true });
  });

  afterAll(async () => {
    await db.adminBroadcast.deleteMany({ where: { audience: { startsWith: "auto" }, createdAt: { gte: started } } });
    await db.user.deleteMany({ where: { id: { in: Object.values(ids) } } });
  });

  it("tells a member ending within 3 days, once, with their own days and date, and a Renew link", async () => {
    await sendRenewalReminders();
    const notes = await mine("due");
    expect(notes).toHaveLength(1);
    expect(notes[0].type).toBe("admin.message");
    expect(notes[0].link).toBe("/dashboard/membership");
    expect(notes[0].text).toMatch(/^Your membership ends in [23] days: Renew before \d{1,2} [A-Z][a-z]{2} to keep/);
    expect(notes[0].text).not.toMatch(/\{(left|date)\}/);
    expect(pushed("due")).toHaveLength(1);
    expect(pushed("due")[0].payload.url).toBe("/dashboard/membership");
  });

  it("leaves out members ending later, members who renewed, and suspended members", async () => {
    for (const k of ["later", "renewed", "suspended"]) {
      expect(await mine(k), k).toHaveLength(0);
      expect(pushed(k), k).toHaveLength(0);
    }
  });

  it("running again (or the job firing twice) sends nothing new", async () => {
    await sendRenewalReminders();
    await sendRenewalReminders();
    expect(await mine("due")).toHaveLength(1);
    expect(pushed("due")).toHaveLength(1);
  });

  it("logs the run that sent, for the admin, as automatic", async () => {
    const logs = await db.adminBroadcast.findMany({ where: { audience: "auto:3", createdAt: { gte: started } } });
    expect(logs).toHaveLength(1);
    expect(logs[0].recipients).toBeGreaterThanOrEqual(1);
    expect(logs[0].link).toBe("/dashboard/membership");
  });
});
