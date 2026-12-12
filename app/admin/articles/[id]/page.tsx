import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { listFields } from "@/lib/queries";
import { ArticleForm, DeleteArticleButton } from "../../forms";

/** Edits an article, or creates one when the id is "new". */
export default async function EditArticle({ params }: PageProps<"/admin/articles/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const [fields, article] = await Promise.all([
    listFields(),
    id === "new" ? null : db.article.findUnique({
          where: { id },
          include: {
            photos: { orderBy: { sortOrder: "asc" }, select: { id: true, caption: true, alt: true, isCover: true } },
          },
        }),
  ]);
  if (id !== "new" && !article) notFound();

  const values = article
    ? {
        id: article.id,
        title: article.title,
        slug: article.slug,
        excerpt: article.excerpt,
        body: article.body,
        fieldId: article.fieldId,
        authorName: article.authorName,
        tags: article.tags.join(", "),
        published: article.status === "PUBLISHED",
        photos: article.photos,
      }
    : { title: "", slug: "", excerpt: "", body: "", fieldId: fields[0]?.id ?? "", authorName: "", tags: "", published: false };

  const published = article?.status === "PUBLISHED";

  return (
    <div className="max-w-3xl">
      <Link href="/admin/articles" className="adm-back">
        <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="m12 5-5 5 5 5" />
        </svg>
        All articles
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="min-w-0">
          <p className="pay-eyebrow">{article ? "Edit article" : "New article"}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1>{article ? article.title : "Write a new story"}</h1>
            {article && <span className={`pay-status ${published ? "pay-status-ok" : "adm-badge-mute"}`}>{published ? "Published" : "Draft"}</span>}
          </div>
        </div>
        {article && (
          <div className="flex items-center gap-2">
            <Link href={`/articles/${article.slug}`} target="_blank" className="adm-manage">
              View ↗
            </Link>
            <DeleteArticleButton id={article.id} title={article.title} className="sh-remove" />
          </div>
        )}
      </div>
      <section className="card off-form mt-6">
        <ArticleForm values={values} fields={fields.map((f) => ({ value: f.id, label: f.name }))} />
      </section>
    </div>
  );
}
