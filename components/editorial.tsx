import Link from "next/link";
import { FieldTag, formatDate } from "@/components/ArticleCard";
import { copy } from "@/content/copy";
import type { EditorialArticle, FacultyComment } from "@/lib/editorial";

// The warm editorial pieces shared by /dashboard and the app home: stat cards, article cards
// (field tag, read time, author) and the faculty comments panel. Colours come from the
// .editorial tokens in globals.css, so each piece works in light and dark.

const t = copy.editorial;

export function StatCard({ label, value, hint, href }: { label: string; value: React.ReactNode; hint?: React.ReactNode; href?: string }) {
  const body = (
    <>
      <p className="text-[0.8125rem] text-mute">{label}</p>
      <p className="mt-1 font-serif text-[2rem] leading-none tabular-nums">{value}</p>
      {hint && <p className="mt-2 text-[0.8125rem] text-mute">{hint}</p>}
    </>
  );
  const cls = "ed-card block p-4 sm:p-5";
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:border-tika`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatRow({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{children}</div>;
}

export function EditorialArticleCard({ article, compact = false }: { article: EditorialArticle; compact?: boolean }) {
  return (
    <article className="ed-card flex h-full flex-col p-5">
      <div className="flex items-center justify-between gap-3 text-[0.8125rem] text-mute">
        <FieldTag slug={article.field.slug} name={article.field.name} />
        <span className="tabular-nums">{t.readTime(article.minutes)}</span>
      </div>
      <h3 className={`mt-3 font-serif leading-snug ${compact ? "text-[1.25rem]" : "text-[1.5rem]"}`}>
        <Link href={`/articles/${article.slug}`} className="hover:text-tika">
          {article.title}
        </Link>
      </h3>
      {!compact && <p className="mt-2 line-clamp-3 flex-1 text-[0.9375rem] text-mute">{article.excerpt}</p>}
      <p className="mt-4 text-[0.8125rem]">
        <span className="text-mute">{t.by} </span>
        <span className="font-medium">{article.authorName}</span>
        {article.publishedAt && <span className="text-mute"> · {formatDate(article.publishedAt)}</span>}
      </p>
    </article>
  );
}

/** Faculty comments: the list for members, a locked prompt to upgrade for everyone else. */
export function FacultyPanel({ comments, locked, upgradeHref = "/dashboard/membership" }: { comments: FacultyComment[]; locked: boolean; upgradeHref?: string }) {
  return (
    <section aria-labelledby="faculty-h" className="ed-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="faculty-h" className="font-serif text-[1.25rem]">
          {t.faculty}
        </h2>
        {locked && <LockIcon />}
      </div>
      {locked ? (
        <div className="mt-4">
          {/* A blurred hint of what's inside, not real comments. */}
          <div aria-hidden="true" className="space-y-3 select-none">
            {[0.9, 0.7, 0.8].map((w, i) => (
              <div key={i} className="space-y-1.5 border-t border-line pt-3 blur-[2px]">
                <div className="h-2.5 rounded-full bg-line" style={{ width: `${w * 60}%` }} />
                <div className="h-2.5 rounded-full bg-line" style={{ width: `${w * 100}%` }} />
              </div>
            ))}
          </div>
          <p className="mt-5 font-medium">{t.lockedHeading}</p>
          <p className="mt-1 text-[0.9375rem] text-mute">{t.lockedBody}</p>
          <Link href={upgradeHref} className="btn btn-sm mt-4 w-full">
            {t.lockedCta}
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-1 text-[0.8125rem] text-mute">{t.facultyIntro}</p>
          {comments.length === 0 ? (
            <p className="mt-4 text-[0.9375rem] text-mute">{t.facultyEmpty}</p>
          ) : (
            <ul className="mt-2">
              {comments.map((c) => (
                <li key={c.id} className="border-t border-line py-3 first:border-t-0">
                  <p className="line-clamp-4 text-[0.9375rem]">“{c.body}”</p>
                  <p className="mt-1.5 text-[0.8125rem] text-mute">
                    <span className="font-medium text-ink">{c.user.name ?? "Faculty"}</span> {t.on}{" "}
                    <Link href={`/articles/${c.article.slug}#comments-h`} className="hover:text-tika">
                      {c.article.title}
                    </Link>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 text-mute" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="10" rx="1.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
  );
}
