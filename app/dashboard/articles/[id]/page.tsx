import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContributor } from "@/lib/access";
import { db } from "@/lib/db";
import { listFields } from "@/lib/queries";
import { DeleteMyArticleButton, MyArticleForm } from "../forms";

export const metadata: Metadata = { title: "Write an article" };

/** Edits one of the contributor's own articles, or starts a new one when the id is "new". */
export default async function EditMyArticle({ params }: PageProps<"/dashboard/articles/[id]">) {
  const viewer = await requireContributor();
  const { id } = await params;
  const [fields, article] = await Promise.all([
    listFields(),
    id === "new" ? null : db.article.findFirst({ where: { id, authorId: viewer.user.id } }),
  ]);
  if (id !== "new" && !article) notFound();

  const values = article
    ? {
        id: article.id,
        title: article.title,
        excerpt: article.excerpt,
        body: article.body,
        fieldId: article.fieldId,
        tags: article.tags.join(", "),
        published: article.status === "PUBLISHED",
      }
    : { title: "", excerpt: "", body: "", fieldId: viewer.user.fieldId ?? fields[0]?.id ?? "", tags: "", published: false };

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link href="/dashboard/articles" className="link text-sm">
        ← My articles
      </Link>
      <div className="mt-4 flex items-center justify-between gap-4">
        <h1 className="text-4xl font-medium text-brown">{article ? "Edit article" : "Write an article"}</h1>
        {article && <DeleteMyArticleButton id={article.id} title={article.title} className="btn btn-sm" />}
      </div>
      <p className="mt-2 text-sm">Your byline: {viewer.user.name?.trim() || viewer.user.email.split("@")[0]}</p>
      <div className="mt-8">
        <MyArticleForm values={values} fields={fields.map((f) => ({ value: f.id, label: f.name }))} />
      </div>
    </main>
  );
}
