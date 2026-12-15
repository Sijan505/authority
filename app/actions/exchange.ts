"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { copy } from "@/content/copy";
import { AccessError, assertViewer } from "@/lib/access";
import { runAction } from "@/lib/action";
import { db } from "@/lib/db";
import {
  DESCRIPTION_MAX,
  TITLE_MAX,
  canRenew,
  expiryFrom,
  findVisiblePost,
  hasContactDetails,
  inExchange,
  underDailyLimit,
} from "@/lib/exchange";
import { notify } from "@/lib/notify";
import { blockedEitherWay, connectionBetween, isActiveMember } from "@/lib/social";
import { readPhoto } from "@/lib/upload-photo";
import { fieldErrors, type ActionState } from "@/lib/validation";

const t = copy.exchange;
const DAY = 86_400_000;
const nameOf = (u: { name: string | null }) => (u.name ?? "").trim() || "An Authority member";
const id = z.string().trim().min(1).max(40);

/** Members of The Exchange only (active members with a field, and admins). */
async function exchangeViewer() {
  const viewer = await assertViewer();
  if (!inExchange(viewer)) throw new AccessError(copy.errors.forbidden);
  return viewer;
}

function refresh() {
  revalidatePath("/app/exchange", "layout");
  revalidatePath("/exchange");
  revalidatePath("/admin/exchange");
}

const postSchema = z.object({
  fieldId: id,
  title: z
    .string()
    .trim()
    .min(3, "Give it a short title.")
    .max(TITLE_MAX, `Keep the title under ${TITLE_MAX} characters.`)
    .refine((v) => !hasContactDetails(v), t.new.noContact),
  description: z
    .string()
    .trim()
    .min(10, "Say a little more about what you're looking for.")
    .max(DESCRIPTION_MAX, `Keep it under ${DESCRIPTION_MAX} characters.`)
    .refine((v) => !hasContactDetails(v), t.new.noContact),
});

/** "Open to collab": a new post, waiting for an admin's review. */
export async function createExchangePost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("exchange-post", { max: 5, windowSeconds: 86_400 }, async (): Promise<ActionState> => {
    const viewer = await exchangeViewer();
    const parsed = postSchema.safeParse({
      fieldId: formData.get("fieldId") ?? "",
      title: formData.get("title") ?? "",
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
    const v = parsed.data;
    if (!(await db.field.findUnique({ where: { id: v.fieldId }, select: { id: true } }))) return { errors: { fieldId: "Choose a field." } };
    const photo = await readPhoto(formData);
    if (photo && "error" in photo) return { errors: { photo: photo.error }, message: photo.error };

    const post = await db.exchangePost.create({
      data: { userId: viewer.user.id, fieldId: v.fieldId, title: v.title, description: v.description, ...(photo ? { photo: { create: photo } } : {}) },
    });

    // Tell the admins there's something to review.
    after(async () => {
      const admins = await db.user.findMany({ where: { role: "ADMIN", status: "ACTIVE", id: { not: viewer.user.id } }, select: { id: true } });
      for (const a of admins) {
        await notify(a.id, { type: "exchange.new", ...t.notice.newPost(post.title), link: "/admin/exchange", actorId: viewer.user.id }).catch((err) =>
          console.error("[exchange] notify", err),
        );
      }
    });
    refresh();
    return { ok: true, message: t.new.sent };
  });
}

/** Another 30 days for a post in its last week (or just expired). */
export async function renewExchangePost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("exchange", { max: 60, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await exchangeViewer();
    const post = await db.exchangePost.findUnique({ where: { id: String(formData.get("postId") ?? "") } });
    if (!post || post.userId !== viewer.user.id) return { message: t.unavailable };
    if (!canRenew(post)) return { message: t.renewTooEarly };
    const now = new Date();
    await db.exchangePost.update({ where: { id: post.id }, data: { expiresAt: expiryFrom(now), renewedAt: now } });
    refresh();
    return { ok: true, message: t.renewed };
  });
}

/** The poster takes their own post down (any status). */
export async function deleteExchangePost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("exchange", { max: 60, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await exchangeViewer();
    const post = await db.exchangePost.findUnique({ where: { id: String(formData.get("postId") ?? "") }, select: { id: true, userId: true } });
    if (!post || post.userId !== viewer.user.id) return { ok: true };
    await db.exchangePost.delete({ where: { id: post.id } });
    refresh();
    return { ok: true, message: "Post deleted." };
  });
}

/** "Interested": tells the poster; at most 10 a day. Phone and email are never sent. */
export async function sendExchangeInterest(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("exchange", { max: 60, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await exchangeViewer();
    const post = await findVisiblePost(viewer, String(formData.get("postId") ?? ""));
    if (!post || post.status !== "APPROVED" || post.userId === viewer.user.id) return { message: t.unavailable };
    if (await db.exchangeInterest.findUnique({ where: { postId_senderId: { postId: post.id, senderId: viewer.user.id } } })) {
      return { ok: true, message: t.interestSentMessage };
    }
    const sent = await db.exchangeInterest.count({ where: { senderId: viewer.user.id, createdAt: { gte: new Date(Date.now() - DAY) } } });
    if (!underDailyLimit(sent)) return { message: t.rateLimit };

    await db.exchangeInterest.create({ data: { postId: post.id, senderId: viewer.user.id } });
    await notify(post.userId, { type: "exchange.interest", ...t.notice.interest(nameOf(viewer.user), post.title), link: "/app/exchange/mine", actorId: viewer.user.id });
    refresh();
    return { ok: true, message: t.interestSentMessage };
  });
}

/** The poster accepts (connecting the two in CONNECT) or declines (the sender is told). */
export async function respondExchangeInterest(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("exchange", { max: 120, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await exchangeViewer();
    const decision = formData.get("decision") === "accept" ? "accept" : "decline";
    const interest = await db.exchangeInterest.findUnique({
      where: { id: String(formData.get("interestId") ?? "") },
      include: { post: { select: { id: true, userId: true, title: true } } },
    });
    if (!interest || interest.post.userId !== viewer.user.id) return { message: t.unavailable };
    if (interest.status !== "PENDING") return { ok: true, message: interest.status === "ACCEPTED" ? t.accepted : t.declined };
    const other = interest.senderId;

    if (decision === "accept") {
      if (!(await isActiveMember(other)) || (await blockedEitherWay(viewer.user.id, other))) return { message: copy.social.unavailable };
      const now = new Date();
      const existing = await connectionBetween(viewer.user.id, other);
      await db.$transaction([
        db.exchangeInterest.update({ where: { id: interest.id }, data: { status: "ACCEPTED", respondedAt: now } }),
        // Accepting opens their private thread: an accepted connection, made or upgraded.
        existing
          ? db.connection.update({ where: { id: existing.id }, data: { status: "ACCEPTED", respondedAt: now } })
          : db.connection.create({ data: { requesterId: other, addresseeId: viewer.user.id, status: "ACCEPTED", respondedAt: now } }),
      ]);
      await notify(other, { type: "exchange.accepted", ...t.notice.accepted(nameOf(viewer.user)), link: `/app/messages/${viewer.user.id}`, actorId: viewer.user.id });
      revalidatePath("/app", "layout");
      refresh();
      return { ok: true, message: t.accepted };
    }

    await db.exchangeInterest.update({ where: { id: interest.id }, data: { status: "DECLINED", respondedAt: new Date() } });
    await notify(other, { type: "exchange.declined", ...t.notice.declined(interest.post.title), link: "/app/exchange/mine", actorId: viewer.user.id });
    refresh();
    return { ok: true, message: t.declined };
  });
}

/** Choose to share (or stop sharing) your contact details with someone you've connected with here. */
export async function shareExchangeContact(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("exchange", { max: 60, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await exchangeViewer();
    const share = formData.get("share") === "1";
    const interest = await db.exchangeInterest.findUnique({
      where: { id: String(formData.get("interestId") ?? "") },
      include: { post: { select: { userId: true } } },
    });
    if (!interest || interest.status !== "ACCEPTED") return { message: t.unavailable };
    const asPoster = interest.post.userId === viewer.user.id;
    if (!asPoster && interest.senderId !== viewer.user.id) return { message: t.unavailable };
    await db.exchangeInterest.update({ where: { id: interest.id }, data: asPoster ? { posterShares: share } : { senderShares: share } });
    refresh();
    return { ok: true, message: share ? "Your contact details are shared with them." : "You've stopped sharing your contact details." };
  });
}

const reportSchema = z.object({
  targetType: z.enum(["post", "interest"]),
  targetId: id,
  reason: z.string().trim().min(3, "Please say what's wrong.").max(500),
});

/** Report a post or an interest request to the admins. */
export async function reportExchange(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("report", { max: 10, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await exchangeViewer();
    const parsed = reportSchema.safeParse({
      targetType: formData.get("targetType"),
      targetId: formData.get("targetId"),
      reason: formData.get("reason") ?? "",
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please say what's wrong." };
    const { targetType, targetId, reason } = parsed.data;

    if (targetType === "post") {
      if (!(await findVisiblePost(viewer, targetId))) throw new AccessError(copy.errors.forbidden);
    } else {
      // Only the two people in a request can report it.
      const i = await db.exchangeInterest.findUnique({ where: { id: targetId }, include: { post: { select: { userId: true } } } });
      if (!i || (i.senderId !== viewer.user.id && i.post.userId !== viewer.user.id)) throw new AccessError(copy.errors.forbidden);
    }
    await db.exchangeReport.create({
      data: { reporterId: viewer.user.id, reason, postId: targetType === "post" ? targetId : null, interestId: targetType === "interest" ? targetId : null },
    });
    revalidatePath("/admin/exchange");
    return { ok: true, message: t.reported };
  });
}
