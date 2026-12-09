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

  const byline = viewer.user.name?.trim() || viewer.user.email.split("@")[0];

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-8 lg:py-12">
      <Link href="/dashboard/articles" className="inline-flex items-center gap-1 text-[0.875rem] text-mute hover:text-ink">
        <span aria-hidden="true">‹</span> My articles
      </Link>
      <header className="ed-masthead flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="ed-kicker">{article ? (article.status === "PUBLISHED" ? "Published" : "Draft") : "New article"}</p>
          <h1 className="mt-2 font-serif text-[2.25rem] leading-[1.05] sm:text-[2.75rem]">{article ? "Edit article" : "Write an article"}</h1>
          <p className="mt-3 flex items-center gap-2 text-[0.875rem] text-mute">
            <span className="ed-initial" aria-hidden="true">
              {byline.charAt(0)}
            </span>
            Your byline: <span className="font-medium text-ink">{byline}</span>
          </p>
        </div>
        {article && <DeleteMyArticleButton id={article.id} title={article.title} className="btn btn-alt btn-sm !rounded-full text-error" />}
      </header>
      <MyArticleForm values={values} fields={fields.map((f) => ({ value: f.id, label: f.name }))} />
    </main>
  );
}
