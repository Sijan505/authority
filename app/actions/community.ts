"use server";

import { announceForumPost } from "@/lib/announce";
import { revalidatePath } from "next/cache";
import { copy } from "@/content/copy";
import { AccessError, assertOnboarded, assertPro, canUsePro, hiddenUserIds, memberFieldWhere } from "@/lib/access";
import { runAction } from "@/lib/action";
import { db } from "@/lib/db";
import { notify, previewOf } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { readPhoto } from "@/lib/upload-photo";
import { blockSchema, commentSchema, fieldErrors, postSchema, reportSchema, type ActionState } from "@/lib/validation";

const LIMIT = { max: 20, windowSeconds: 300 };

async function proViewer() {
  return assertPro().catch((e) => {
    throw e instanceof AccessError ? e : new AccessError(copy.errors.forbidden);
  });
}

export async function addComment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("comment", LIMIT, async (): Promise<ActionState> => {
    const viewer = await proViewer();
    const parsed = commentSchema.safeParse({ articleId: formData.get("articleId"), body: formData.get("body"), replyTo: formData.get("replyTo") });
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };

    const article = await db.article.findFirst({
      where: { id: parsed.data.articleId, status: "PUBLISHED" },
      select: { id: true, slug: true, title: true, fieldId: true },
    });
    // Pro members may comment only on articles in their own field.
    if (!article || !canUsePro(viewer, article.fieldId)) throw new AccessError(copy.errors.forbidden);

    // A reply goes under the top-level comment of the one tapped, on this same article.
    const replyTo = parsed.data.replyTo
      ? await db.comment.findFirst({
          where: { id: parsed.data.replyTo, articleId: article.id, removedAt: null, userId: { notIn: await hiddenUserIds(viewer.user.id) } },
          select: { id: true, parentId: true, userId: true },
        })
      : null;
    if (parsed.data.replyTo && !replyTo) throw new AccessError(copy.errors.forbidden);

    // An optional photo, already shrunk on the phone; re-encoded here so no EXIF or GPS is kept.
    const photo = await readPhoto(formData);
    if (photo && "error" in photo) return { errors: { photo: photo.error } };
    if (!parsed.data.body && !photo) return { errors: { body: copy.comments.empty_body } };

    await db.comment.create({
      data: {
        articleId: article.id,
        userId: viewer.user.id,
        body: parsed.data.body,
        parentId: replyTo ? (replyTo.parentId ?? replyTo.id) : null,
        ...(photo ? { photo: { create: photo } } : {}),
      },
    });
    // The person replied to hears about it.
    if (replyTo && replyTo.userId !== viewer.user.id) {
      await notify(replyTo.userId, {
        type: "comment.reply",
        ...copy.social.notice.commentReply(viewer.user.name?.trim() || "A member", article.title),
        preview: parsed.data.body ? previewOf(parsed.data.body) : copy.comments.photoOnly,
        link: `/articles/${article.slug}/comments`,
        actorId: viewer.user.id,
      });
    }
    revalidatePath(`/articles/${article.slug}`);
    revalidatePath(`/articles/${article.slug}/comments`);
    return { ok: true };
  });
}

/** The heart on a comment: like it, or take the like back. Members in the article's field. */
export async function toggleCommentLike(commentId: string): Promise<{ ok: boolean; liked?: boolean; count?: number }> {
  if (typeof commentId !== "string" || !/^[a-z0-9]{10,40}$/i.test(commentId)) return { ok: false };
  try {
    const viewer = await assertPro();
    const me = viewer.user.id;
    if (!(await rateLimit(`like:${me}`, 120, 300))) return { ok: false };
    const comment = await db.comment.findFirst({
      where: { id: commentId, removedAt: null, userId: { notIn: await hiddenUserIds(me) } },
      select: { id: true, article: { select: { slug: true, fieldId: true } } },
    });
    if (!comment || !canUsePro(viewer, comment.article.fieldId)) return { ok: false };
    const key = { commentId_userId: { commentId, userId: me } };
    const had = await db.commentLike.findUnique({ where: key });
    if (had) await db.commentLike.delete({ where: key });
    else await db.commentLike.create({ data: { commentId, userId: me } }).catch(() => null); // a double tap
    const count = await db.commentLike.count({ where: { commentId } });
    revalidatePath(`/articles/${comment.article.slug}/comments`);
    return { ok: true, liked: !had, count };
  } catch {
    return { ok: false };
  }
}

export async function addPost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("post", LIMIT, async (): Promise<ActionState> => {
    const viewer = await proViewer();
    const parsed = postSchema.safeParse({
      body: formData.get("body"),
      parentId: formData.get("parentId") || undefined,
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };
    // Members post in their own field; admins choose one (a reply goes in its post's field).
    let fieldId = viewer.user.fieldId;

    if (parsed.data.parentId) {
      const hidden = await hiddenUserIds(viewer.user.id);
      const parent = await db.discussionPost.findFirst({
        where: { id: parsed.data.parentId, ...memberFieldWhere(viewer), parentId: null, removedAt: null, userId: { notIn: hidden } },
        select: { fieldId: true },
      });
      if (!parent) throw new AccessError(copy.errors.forbidden);
      fieldId = parent.fieldId;
    } else if (viewer.staff) {
      const picked = String(formData.get("fieldId") ?? "");
      const field = picked ? await db.field.findUnique({ where: { id: picked }, select: { id: true } }) : null;
      if (!field) return { errors: { fieldId: copy.discussion.chooseField } };
      fieldId = field.id;
    }
    if (!fieldId) throw new AccessError(copy.errors.forbidden);

    const photo = await readPhoto(formData);
    if (photo && "error" in photo) return { errors: { photo: photo.error } };
    if (!parsed.data.body && !photo) return { errors: { body: copy.comments.empty_body } };

    await db.discussionPost.create({
      data: {
        fieldId,
        userId: viewer.user.id,
        body: parsed.data.body,
        parentId: parsed.data.parentId ?? null,
        ...(photo ? { photo: { create: photo } } : {}),
      },
    });
    await announceForumPost({ userId: viewer.user.id, userName: viewer.user.name?.trim() || "A member", fieldId, parentId: parsed.data.parentId ?? null });
    revalidatePath("/dashboard/discussion");
    revalidatePath("/app/forum");
    return { ok: true };
  });
}

export async function reportContent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("report", { max: 10, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await proViewer();
    const parsed = reportSchema.safeParse({
      targetType: formData.get("targetType"),
      targetId: formData.get("targetId"),
      reason: formData.get("reason"),
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };
    const { targetType, targetId, reason } = parsed.data;

    // Members can only report content they are allowed to see: same field (admins: any field).
    const inField = memberFieldWhere(viewer);
    const visible =
      targetType === "comment"
        ? await db.comment.findFirst({ where: { id: targetId, article: inField } })
        : await db.discussionPost.findFirst({ where: { id: targetId, ...inField } });
    if (!visible) throw new AccessError(copy.errors.forbidden);

    await db.report.create({
      data: {
        reporterId: viewer.user.id,
        reason,
        commentId: targetType === "comment" ? targetId : null,
        postId: targetType === "post" ? targetId : null,
      },
    });
    return { ok: true, message: copy.discussion.reported };
  });
}

export async function toggleBlock(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("block", LIMIT, async (): Promise<ActionState> => {
    const viewer = await assertOnboarded();
    if (viewer.plan !== "PRO") throw new AccessError(copy.errors.forbidden);
    const parsed = blockSchema.safeParse({ userId: formData.get("userId") });
    if (!parsed.success || parsed.data.userId === viewer.user.id) return { message: copy.errors.generic };

    const key = { blockerId_blockedId: { blockerId: viewer.user.id, blockedId: parsed.data.userId } };
    const existing = await db.userBlock.findUnique({ where: key });
    if (existing) await db.userBlock.delete({ where: key });
    else {
      // Members can connect across fields in the app, so blocking works for any member.
      const target = await db.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true } });
      if (!target) throw new AccessError(copy.errors.forbidden);
      await db.$transaction([
        db.userBlock.create({ data: { blockerId: viewer.user.id, blockedId: target.id } }),
        // Blocking also ends any connection or pending request between the two.
        db.connection.deleteMany({
          where: {
            OR: [
              { requesterId: viewer.user.id, addresseeId: target.id },
              { requesterId: target.id, addresseeId: viewer.user.id },
            ],
          },
        }),
      ]);
    }
    revalidatePath("/dashboard", "layout");
    revalidatePath("/app", "layout");
    revalidatePath("/articles/[slug]", "page");
    return { ok: true };
  });
}
