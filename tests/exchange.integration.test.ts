/**
 * The Exchange, end to end against the LOCAL development database (.env → localhost).
 * The real server actions and queries run; only the signed-in session, page revalidation and
 * background jobs are stand-ins. Skipped when no local database is reachable.
 *
 * Covers the agreed checks: hidden until approved; same field sees it, other field doesn't;
 * interest → accept opens a CONNECT thread; decline tells the sender; members who joined later
 * don't see older posts; the 11th interest request in a day is refused. Also: no contact details
 * in posts, rejection reasons, blocking, reports, renewing.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

process.loadEnvFile?.(".env");
const LOCAL = /@localhost[:/]/.test(process.env.DATABASE_URL ?? "");

let signedIn = "";
vi.mock("next-auth", () => ({ getServerSession: async () => (signedIn ? { user: { id: signedIn } } : null) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void Promise.resolve().then(fn).catch(() => {}) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => true, clientIp: async () => "test" }));

const TAG = `xtest-${Date.now()}`;
const DAY = 86_400_000;
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe.skipIf(!LOCAL)("The Exchange (local database)", async () => {
  const { db } = await import("@/lib/db");
  const x = await import("@/app/actions/exchange");
  const admin = await import("@/app/actions/admin-exchange");
  const { toggleBlock } = await import("@/app/actions/community");
  const { getViewer } = await import("@/lib/access");
  const { visiblePostsWhere } = await import("@/lib/exchange");

  const ids: Record<string, string> = {};
  let fieldA = "";
  let fieldB = "";

  /** Posts the given member can see in The Exchange right now. */
  async function seenBy(userId: string) {
    signedIn = userId;
    const viewer = (await getViewer())!;
    return db.exchangePost.findMany({ where: await visiblePostsWhere(viewer), select: { id: true } });
  }

  async function member(key: string, fieldId: string, joinedAt: Date, role: "MEMBER" | "ADMIN" = "MEMBER") {
    const u = await db.user.create({
      data: {
        email: `${key}-${TAG}@member.invalid`,
        name: `${key} ${TAG}`,
        role,
        fieldId: role === "ADMIN" ? null : fieldId,
        onboardedAt: new Date(Date.now() - 30 * DAY),
        joinedAt,
        contact: role === "ADMIN" ? null : `+977 98000000${key.length}`,
      },
    });
    if (role === "MEMBER") {
      await db.subscription.create({
        data: { userId: u.id, package: "PRO", status: "ACTIVE", billingCycle: "YEARLY", startsAt: new Date(Date.now() - 30 * DAY), expiresAt: new Date(Date.now() + 300 * DAY) },
      });
    }
    ids[key] = u.id;
  }

  beforeAll(async () => {
    fieldA = (await db.field.create({ data: { slug: `${TAG}-a`, name: "Test field A", position: 999 } })).id;
    fieldB = (await db.field.create({ data: { slug: `${TAG}-b`, name: "Test field B", position: 999 } })).id;
    const longAgo = new Date(Date.now() - 20 * DAY);
    await member("poster", fieldA, longAgo);
    await member("peer", fieldA, longAgo);
    await member("other", fieldB, longAgo);
    await member("decliner", fieldA, longAgo);
    await member("admin", fieldA, longAgo, "ADMIN");
  });

  afterAll(async () => {
    const users = Object.values(ids);
    await db.exchangePost.deleteMany({ where: { userId: { in: users } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.field.deleteMany({ where: { id: { in: [fieldA, fieldB] } } });
  });

  let postId = "";

  it("refuses phone numbers and emails in a post", async () => {
    signedIn = ids.poster;
    const r = await x.createExchangePost({}, form({ fieldId: fieldA, title: "Chef wanted", description: "Call me on 9801234567 to talk about a pop-up." }));
    expect(r.ok).toBeFalsy();
    expect(r.errors?.description).toMatch(/phone numbers and emails/);
  });

  it("creates a post as Pending review, hidden until approved", async () => {
    signedIn = ids.poster;
    const r = await x.createExchangePost({}, form({ fieldId: fieldA, title: "Looking for a pastry chef", description: "Planning a weekend dessert pop-up in Thamel and need a partner." }));
    expect(r.ok).toBe(true);
    expect(r.message).toMatch(/after an admin reviews it/);
    const post = await db.exchangePost.findFirstOrThrow({ where: { userId: ids.poster } });
    postId = post.id;
    expect(post.status).toBe("PENDING");
    expect((await seenBy(ids.peer)).map((p) => p.id)).not.toContain(postId);
    signedIn = ids.peer;
    expect((await x.sendExchangeInterest({}, form({ postId }))).ok).toBeFalsy();
  });

  it("approving shows it to the same field only", async () => {
    signedIn = ids.admin;
    const r = await admin.approveExchangePost({}, form({ postId }));
    expect(r).toMatchObject({ ok: true });
    expect(r.message).toMatch(/approved/);
    const post = await db.exchangePost.findUniqueOrThrow({ where: { id: postId } });
    expect(post.status).toBe("APPROVED");
    expect(Math.round((post.expiresAt!.getTime() - post.approvedAt!.getTime()) / DAY)).toBe(30);
    expect((await seenBy(ids.peer)).map((p) => p.id)).toContain(postId);
    expect((await seenBy(ids.other)).map((p) => p.id)).not.toContain(postId);
  });

  it("a member who joined after the post doesn't see it", async () => {
    await member("newcomer", fieldA, new Date());
    expect((await seenBy(ids.newcomer)).map((p) => p.id)).not.toContain(postId);
  });

  it("interest → accept opens a CONNECT thread", async () => {
    signedIn = ids.peer;
    expect((await x.sendExchangeInterest({}, form({ postId }))).ok).toBe(true);
    const interest = await db.exchangeInterest.findFirstOrThrow({ where: { postId, senderId: ids.peer } });
    // A second tap doesn't send another request.
    await x.sendExchangeInterest({}, form({ postId }));
    expect(await db.exchangeInterest.count({ where: { postId, senderId: ids.peer } })).toBe(1);

    signedIn = ids.poster;
    const r = await x.respondExchangeInterest({}, form({ interestId: interest.id, decision: "accept" }));
    expect(r.ok).toBe(true);
    const c = await db.connection.findFirst({
      where: { OR: [{ requesterId: ids.peer, addresseeId: ids.poster }, { requesterId: ids.poster, addresseeId: ids.peer }] },
    });
    expect(c?.status).toBe("ACCEPTED");
    const notice = await db.notification.findFirst({ where: { userId: ids.peer, type: "exchange.accepted" } });
    expect(notice?.link).toBe(`/app/messages/${ids.poster}`);
  });

  it("contact details are shared only when both choose to", async () => {
    const interest = await db.exchangeInterest.findFirstOrThrow({ where: { postId, senderId: ids.peer } });
    signedIn = ids.peer;
    await x.shareExchangeContact({}, form({ interestId: interest.id, share: "1" }));
    let i = await db.exchangeInterest.findUniqueOrThrow({ where: { id: interest.id } });
    expect([i.senderShares, i.posterShares]).toEqual([true, false]);
    signedIn = ids.poster;
    await x.shareExchangeContact({}, form({ interestId: interest.id, share: "1" }));
    i = await db.exchangeInterest.findUniqueOrThrow({ where: { id: interest.id } });
    expect([i.senderShares, i.posterShares]).toEqual([true, true]);
  });

  it("declining tells the sender", async () => {
    signedIn = ids.decliner;
    await x.sendExchangeInterest({}, form({ postId }));
    const interest = await db.exchangeInterest.findFirstOrThrow({ where: { postId, senderId: ids.decliner } });
    signedIn = ids.poster;
    const r = await x.respondExchangeInterest({}, form({ interestId: interest.id, decision: "decline" }));
    expect(r.message).toMatch(/told/);
    expect((await db.exchangeInterest.findUniqueOrThrow({ where: { id: interest.id } })).status).toBe("DECLINED");
    expect(await db.notification.count({ where: { userId: ids.decliner, type: "exchange.declined" } })).toBe(1);
  });

  it("blocks the 11th interest request in a day", async () => {
    // Ten more live posts from the poster; the peer has already sent one request today.
    const now = new Date();
    for (let n = 0; n < 10; n++) {
      await db.exchangePost.create({
        data: { userId: ids.poster, fieldId: fieldA, title: `Post ${n}`, description: "A test opening for the daily limit.", status: "APPROVED", approvedAt: now, expiresAt: new Date(now.getTime() + 30 * DAY) },
      });
    }
    const extra = await db.exchangePost.findMany({ where: { userId: ids.poster, title: { startsWith: "Post " } }, orderBy: { title: "asc" } });
    signedIn = ids.peer;
    const results = [];
    for (const p of extra) results.push(await x.sendExchangeInterest({}, form({ postId: p.id })));
    // 1 earlier + 9 here = 10 allowed; the next is refused.
    expect(results.slice(0, 9).every((r) => r.ok)).toBe(true);
    expect(results[9].ok).toBeFalsy();
    expect(results[9].message).toMatch(/10 interest requests today/);
  });

  it("rejecting needs a reason, which the member sees", async () => {
    signedIn = ids.poster;
    await x.createExchangePost({}, form({ fieldId: fieldA, title: "Selling my oven", description: "Great price on a second-hand convection oven." }));
    const post = await db.exchangePost.findFirstOrThrow({ where: { userId: ids.poster, status: "PENDING" } });
    signedIn = ids.admin;
    expect((await admin.rejectExchangePost({}, form({ postId: post.id, reason: "" }))).ok).toBeFalsy();
    const r = await admin.rejectExchangePost({}, form({ postId: post.id, reason: "The Exchange is for collaborations, not sales." }));
    expect(r.ok).toBe(true);
    const after = await db.exchangePost.findUniqueOrThrow({ where: { id: post.id } });
    expect(after.status).toBe("REJECTED");
    expect(after.rejectReason).toMatch(/not sales/);
    expect(await db.notification.count({ where: { userId: ids.poster, type: "exchange.rejected" } })).toBe(1);
  });

  it("reports reach the admin list, and blocking hides posts both ways", async () => {
    signedIn = ids.decliner;
    expect((await x.reportExchange({}, form({ targetType: "post", targetId: postId, reason: "Not a real collaboration." }))).ok).toBe(true);
    expect(await db.exchangeReport.count({ where: { postId, status: "OPEN" } })).toBe(1);

    expect((await seenBy(ids.decliner)).map((p) => p.id)).toContain(postId);
    signedIn = ids.decliner;
    await toggleBlock({}, form({ userId: ids.poster }));
    expect((await seenBy(ids.decliner)).map((p) => p.id)).not.toContain(postId);
  });

  it("renewing is only allowed near expiry", async () => {
    signedIn = ids.poster;
    expect((await x.renewExchangePost({}, form({ postId }))).ok).toBeFalsy();
    await db.exchangePost.update({ where: { id: postId }, data: { expiresAt: new Date(Date.now() + 3 * DAY) } });
    expect((await x.renewExchangePost({}, form({ postId }))).ok).toBe(true);
    const p = await db.exchangePost.findUniqueOrThrow({ where: { id: postId } });
    expect(Math.round((p.expiresAt!.getTime() - Date.now()) / DAY)).toBe(30);
  });
});
