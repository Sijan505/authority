"use server";

import { announceExchangePost } from "@/lib/announce";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { copy } from "@/content/copy";
import { assertAdmin } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { EXCHANGE_DAYS, expiryFrom } from "@/lib/exchange";
import { notify } from "@/lib/notify";
import type { ActionState } from "@/lib/validation";

// Admin → The Exchange: review new posts and handle reports. Every result is a popup (FormMessage).

const LIMIT = { max: 200, windowSeconds: 600 };
const t = copy.exchange;

function refresh() {
  revalidatePath("/admin/exchange");
  revalidatePath("/app/exchange", "layout");
  revalidatePath("/exchange");
}

/** Approve: live for 30 days from now, and the member is told. */
export async function approveExchangePost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const post = await db.exchangePost.findUnique({ where: { id: String(formData.get("postId") ?? "") } });
    if (!post) return { message: "That post no longer exists. Reload the page." };
    if (post.status !== "PENDING") return { ok: true, warning: true, message: `“${post.title}” was already reviewed.` };
    const now = new Date();
    await db.exchangePost.update({
      where: { id: post.id },
      data: { status: "APPROVED", approvedAt: now, expiresAt: expiryFrom(now), reviewedById: admin.user.id, reviewedAt: now, rejectReason: "" },
    });
    await audit(db, { actorId: admin.user.id, action: "exchange.approve", targetType: "exchange_post", targetId: post.id, details: { title: post.title } });
    await notify(post.userId, { type: "exchange.approved", ...t.notice.approved(post.title), link: "/app/exchange/mine", actorId: admin.user.id });
    await announceExchangePost(post);
    refresh();
    return { ok: true, message: `“${post.title}” approved. It's live for ${EXCHANGE_DAYS} days.` };
  });
}

const reasonSchema = z.string().trim().min(3, "Give the member a reason (at least a few words).").max(300, "Keep the reason under 300 characters.");

/** Reject with a reason the member sees. */
export async function rejectExchangePost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const reason = reasonSchema.safeParse(formData.get("reason") ?? "");
    if (!reason.success) return { errors: { reason: reason.error.issues[0].message }, message: `Not rejected: ${reason.error.issues[0].message.toLowerCase()}` };
    const post = await db.exchangePost.findUnique({ where: { id: String(formData.get("postId") ?? "") } });
    if (!post) return { message: "That post no longer exists. Reload the page." };
    if (post.status !== "PENDING") return { ok: true, warning: true, message: `“${post.title}” was already reviewed.` };
    const now = new Date();
    await db.exchangePost.update({
      where: { id: post.id },
      data: { status: "REJECTED", rejectReason: reason.data, reviewedById: admin.user.id, reviewedAt: now },
    });
    await audit(db, { actorId: admin.user.id, action: "exchange.reject", targetType: "exchange_post", targetId: post.id, details: { title: post.title, reason: reason.data } });
    await notify(post.userId, { type: "exchange.rejected", ...t.notice.rejected(post.title), link: "/app/exchange/mine", actorId: admin.user.id });
    refresh();
    return { ok: true, message: `“${post.title}” rejected. The member will see your reason.` };
  });
}

/** A report: take the post down (or end the request), or dismiss it. */
export async function resolveExchangeReport(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const action = formData.get("action") === "remove" ? "remove" : "dismiss";
    const report = await db.exchangeReport.findUnique({ where: { id: String(formData.get("reportId") ?? "") } });
    if (!report) return { message: "That report no longer exists. Reload the page." };
    if (report.status !== "OPEN") return { ok: true, warning: true, message: "That report was already handled." };
    const now = new Date();

    await db.$transaction(async (tx) => {
      if (action === "remove" && report.postId) {
        await tx.exchangePost.update({ where: { id: report.postId }, data: { status: "REMOVED", reviewedById: admin.user.id, reviewedAt: now } });
        // Every open report on the same post is settled with it.
        await tx.exchangeReport.updateMany({ where: { postId: report.postId, status: "OPEN" }, data: { status: "RESOLVED", resolvedById: admin.user.id, resolvedAt: now } });
      }
      if (action === "remove" && report.interestId) {
        await tx.exchangeInterest.update({ where: { id: report.interestId }, data: { status: "DECLINED", respondedAt: now } });
      }
      await tx.exchangeReport.update({
        where: { id: report.id },
        data: { status: action === "remove" ? "RESOLVED" : "DISMISSED", resolvedById: admin.user.id, resolvedAt: now },
      });
      await audit(tx, {
        actorId: admin.user.id,
        action: action === "remove" ? "exchange.remove" : "exchange.dismiss_report",
        targetType: report.postId ? "exchange_post" : "exchange_interest",
        targetId: report.postId ?? report.interestId ?? report.id,
      });
    });
    refresh();
    return {
      ok: true,
      message: action === "dismiss" ? "Report dismissed." : report.postId ? "Post taken down." : "Request ended.",
    };
  });
}
