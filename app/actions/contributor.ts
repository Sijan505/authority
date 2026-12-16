"use server";

import { announceArticle } from "@/lib/announce";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AccessError, assertContributor } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { articleSchema, fieldErrors, slugify, type ActionState } from "@/lib/validation";

// Contributors (anyone signed in and onboarded) write and publish their own articles here.
// They can only ever touch articles whose authorId is theirs; admins manage the rest in /admin.

const LIMIT = { max: 30, windowSeconds: 3600 };

/** A slug no other article uses: the title's slug, then -2, -3… */
async function freeSlug(title: string, ownId?: string) {
  const base = slugify(title) || "article";
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? base : `${base.slice(0, 75)}-${n}`;
    const clash = await db.article.findFirst({ where: { slug, NOT: ownId ? { id: ownId } : undefined }, select: { id: true } });
    if (!clash) return slug;
  }
  return `${base.slice(0, 70)}-${Date.now().toString(36)}`;
}

export async function saveMyArticle(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await assertContributor().catch(() => null);
  if (!viewer) return { message: "Please sign in again." };

  const result = await runAction(
    "contributor-article",
    LIMIT,
    async (): Promise<ActionState> => {
      const parsed = articleSchema.safeParse({
        id: formData.get("id") || undefined,
        title: formData.get("title"),
        slug: "",
        excerpt: formData.get("excerpt"),
        body: formData.get("body"),
        fieldId: formData.get("fieldId"),
        // The byline is always the contributor's own name.
        authorName: viewer.user.name?.trim() || viewer.user.email.split("@")[0],
        tags: formData.get("tags") ?? "",
        publish: formData.get("publish") ?? undefined,
      });
      if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
      const v = parsed.data;
      if (!(await db.field.findUnique({ where: { id: v.fieldId } }))) return { errors: { fieldId: "Choose a field." } };

      const existing = v.id ? await db.article.findUnique({ where: { id: v.id } }) : null;
      if (v.id && (!existing || existing.authorId !== viewer.user.id)) throw new AccessError("You can only edit your own articles.");

      const data = {
        title: v.title,
        // Keep a published article's link stable; drafts follow the title.
        slug: existing?.status === "PUBLISHED" ? existing.slug : await freeSlug(v.title, existing?.id),
        excerpt: v.excerpt,
        body: v.body,
        fieldId: v.fieldId,
        authorName: v.authorName,
        tags: v.tags,
        status: v.publish ? ("PUBLISHED" as const) : ("DRAFT" as const),
        publishedAt: v.publish ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
      };
      const saved = existing ? await db.article.update({ where: { id: existing.id }, data }) : await db.article.create({ data: { ...data, authorId: viewer.user.id } });
      // Members hear about an article the first time it's published, not on later edits.
      if (v.publish && !existing?.publishedAt) await announceArticle(saved.id);

      revalidatePath("/", "layout");
      return { ok: true };
    },
    viewer.user.id,
  );
  if (result.ok) redirect("/dashboard/articles");
  return result;
}

/** Deletes one of the contributor's own articles; its comments cascade. */
export async function deleteMyArticle(formData: FormData) {
  const viewer = await assertContributor();
  const id = String(formData.get("id") ?? "");
  await db.$transaction(async (tx) => {
    const article = await tx.article.findFirst({ where: { id, authorId: viewer.user.id }, select: { id: true, title: true, slug: true } });
    if (!article) return;
    await tx.article.delete({ where: { id } });
    await audit(tx, {
      actorId: viewer.user.id,
      action: "article.delete",
      targetType: "article",
      targetId: id,
      details: { title: article.title, slug: article.slug, by: "author" },
    });
  });
  revalidatePath("/", "layout");
  redirect("/dashboard/articles");
}
