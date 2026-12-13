import Link from "next/link";
import { CoverPhoto, FieldTag, formatDate } from "@/components/ArticleCard";
import { copy } from "@/content/copy";
import { fieldConfig } from "@/content/fields";
import type { EditorialArticle, FacultyComment } from "@/lib/editorial";
import { cssVars } from "@/lib/css-vars";

// The warm editorial pieces shared by /dashboard and the app home: the masthead greeting,
// stat cards, the cover story, article cards (field tag, read time, author) and the faculty
// comments panel. Colours come from the .editorial tokens in globals.css, so each piece
// works in light and dark.

const t = copy.editorial;

/** A field's colours as CSS variables, for tags and artwork. */
const fieldVars = (slug: string) => {
  const f = fieldConfig(slug);
  return cssVars({ "--tag": f.accent, "--tag-tint": f.tint });
};

/** The date, a greeting in the serif with the name in italic red, and a fine rule: a magazine masthead. */
export function Masthead({ date, greeting, name, children }: { date: string; greeting: string; name?: string; children?: React.ReactNode }) {
  return (
    <header className="ed-masthead">
      <p className="ed-kicker">{date}</p>
      <h1 className="mt-2 font-serif text-[2.5rem] leading-[1.05] tracking-[-0.01em] sm:text-[3.25rem]">
        {greeting}
        {name && (
          <>
            , <em className="text-tika">{name}</em>
          </>
        )}
      </h1>
      {children}
    </header>
  );
}

export function StatCard({ label, value, hint, href, feature = false }: { label: string; value: React.ReactNode; hint?: React.ReactNode; href?: string; feature?: boolean }) {
  const body = (
    <>
      <p className="ed-kicker">{label}</p>
      <p className="mt-3 font-serif text-[2rem] leading-none sm:text-[2.5rem] tracking-[-0.02em] tabular-nums">{value}</p>
      {hint && <p className="mt-2 text-[0.8125rem] text-mute">{hint}</p>}
    </>
  );
  const cls = `ed-card ed-stat block p-4 sm:p-5 ${feature ? "ed-stat-feature col-span-2 sm:col-span-1" : ""}`;
  return href ? (
    <Link href={href} className={`${cls} ed-lift`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatRow({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">{children}</div>;
}

/** Artwork in the field's colours: a tinted panel with the field's initial set large in the serif. */
export function FieldArt({ slug, name, className = "", size = "lg" }: { slug: string; name: string; className?: string; size?: "sm" | "lg" | "xl" }) {
  const letter = { sm: "text-[2.75rem]", lg: "text-[5.5rem]", xl: "text-[9rem]" }[size];
  return (
    <div className={`ed-art ${className}`} style={fieldVars(slug)} aria-hidden="true">
      <span className={`ed-art-letter font-serif italic ${letter}`}>{name.charAt(0)}</span>
    </div>
  );
}

/** The article's cover photo if it has one, otherwise its field artwork, in the same box. */
function ArticleArt({
  article,
  className = "",
  size,
  sizes,
}: {
  article: EditorialArticle;
  className?: string;
  size?: "sm" | "lg" | "xl";
  sizes: string;
}) {
  const cover = article.photos[0];
  return cover ? (
    <CoverPhoto id={cover.id} sizes={sizes} className={size === "sm" ? className : `w-full ${className}`} />
  ) : (
    <FieldArt slug={article.field.slug} name={article.field.name} size={size} className={className} />
  );
}

function Byline({ article }: { article: EditorialArticle }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-[0.8125rem]">
      <span className="ed-initial" aria-hidden="true">
        {article.authorName.charAt(0)}
      </span>
      <span>
        <span className="text-mute">{t.by} </span>
        <span className="font-medium">{article.authorName}</span>
      </span>
      {article.publishedAt && <span className="text-mute">· {formatDate(article.publishedAt)}</span>}
    </p>
  );
}

/** The newest piece as a cover story: large artwork beside a large serif headline. */
export function CoverStory({ article }: { article: EditorialArticle }) {
  return (
    <article className="ed-card ed-lift group grid overflow-hidden md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <ArticleArt article={article} size="xl" sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[16/10] md:aspect-auto md:h-full md:min-h-[20rem]" />
      <div className="flex flex-col p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <p className="ed-kicker text-tika">{t.cover}</p>
          <span className="text-[0.8125rem] text-mute tabular-nums">{t.readTime(article.minutes)}</span>
        </div>
        <div className="mt-4">
          <FieldTag slug={article.field.slug} name={article.field.name} />
        </div>
        <h3 className="mt-3 font-serif text-[1.875rem] leading-[1.12] tracking-[-0.01em] sm:text-[2.25rem]">
          <Link href={`/articles/${article.slug}`} className="ed-title-link">
            {article.title}
          </Link>
        </h3>
        <p className="mt-3 line-clamp-4 flex-1 text-mute">{article.excerpt}</p>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <Byline article={article} />
          <span className="text-[0.875rem] text-tika transition-transform group-hover:translate-x-1" aria-hidden="true">
            {t.readMore} →
          </span>
        </div>
      </div>
    </article>
  );
}

/** An article card. Full: artwork on top. Compact (the app): a small artwork square beside the title. */
export function EditorialArticleCard({ article, compact = false }: { article: EditorialArticle; compact?: boolean }) {
  if (compact) {
    return (
      <article className="ed-card ed-lift flex gap-4 p-3">
        <ArticleArt article={article} size="sm" sizes="80px" className="h-20 w-20 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex items-center justify-between gap-2 text-[0.75rem] text-mute">
            <FieldTag slug={article.field.slug} name={article.field.name} />
            <span className="tabular-nums">{t.readTime(article.minutes)}</span>
          </div>
          <h3 className="mt-1.5 line-clamp-2 font-serif text-[1.125rem] leading-snug">
            <Link href={`/articles/${article.slug}`} className="ed-title-link">
              {article.title}
            </Link>
          </h3>
          <p className="mt-1 truncate text-[0.75rem] text-mute">
            {t.by} <span className="font-medium text-ink">{article.authorName}</span>
          </p>
        </div>
      </article>
    );
  }
  return (
    <article className="ed-card ed-lift flex h-full flex-col overflow-hidden">
      <ArticleArt article={article} sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[16/7]" />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3 text-[0.8125rem] text-mute">
          <FieldTag slug={article.field.slug} name={article.field.name} />
          <span className="tabular-nums">{t.readTime(article.minutes)}</span>
        </div>
        <h3 className="mt-3 font-serif text-[1.375rem] leading-snug">
          <Link href={`/articles/${article.slug}`} className="ed-title-link">
            {article.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-[0.9375rem] text-mute">{article.excerpt}</p>
        <div className="mt-4 border-t border-line pt-3">
          <Byline article={article} />
        </div>
      </div>
    </article>
  );
}

/** A picture tile for the Discover grid: tall field artwork, then the title, author and read time. */
export function ExploreTile({ article }: { article: EditorialArticle }) {
  return (
    <article className="ed-card ed-lift group flex h-full flex-col overflow-hidden">
      <Link href={`/articles/${article.slug}`} className="flex h-full flex-col" aria-label={article.title}>
        <div className="relative">
          <ArticleArt article={article} sizes="(min-width: 768px) 25vw, 50vw" className="aspect-[4/5]" />
          <span className="absolute top-2.5 left-2.5">
            <FieldTag slug={article.field.slug} name={article.field.name} />
          </span>
          <span className="absolute right-2.5 bottom-2.5 rounded-full bg-paper/85 px-2 py-0.5 text-[0.6875rem] text-ink tabular-nums backdrop-blur">
            {t.readTime(article.minutes)}
          </span>
        </div>
        <div className="flex flex-1 flex-col p-3">
          <h3 className="line-clamp-3 font-serif text-[1.0625rem] leading-snug group-hover:text-tika">{article.title}</h3>
          <p className="mt-auto truncate pt-2 text-[0.75rem] text-mute">
            {t.by} <span className="font-medium text-ink">{article.authorName}</span>
          </p>
        </div>
      </Link>
    </article>
  );
}

/** Faculty comments: the list for members, a locked prompt to upgrade for everyone else. */
export function FacultyPanel({ comments, locked, upgradeHref = "/dashboard/membership" }: { comments: FacultyComment[]; locked: boolean; upgradeHref?: string }) {
  return (
    <section aria-labelledby="faculty-h" className="ed-card overflow-hidden">
      <div className="ed-panel-head px-5 pt-5 pb-4">
        <p className="ed-kicker text-tika">{t.facultyKicker}</p>
        <h2 id="faculty-h" className="mt-1 font-serif text-[1.5rem] leading-tight">
          {t.faculty}
        </h2>
        {!locked && <p className="mt-1 text-[0.8125rem] text-mute">{t.facultyIntro}</p>}
      </div>
      {locked ? (
        <div className="relative px-5 pb-5">
          {/* A blurred hint of what's inside, not real comments. */}
          <div aria-hidden="true" className="space-y-4 pt-1 select-none">
            {[0.9, 0.7, 0.8].map((w, i) => (
              <div key={i} className="flex gap-3 blur-[3px]">
                <span className="ed-initial shrink-0">·</span>
                <div className="flex-1 space-y-1.5 pt-1">
                  <div className="h-2.5 rounded-full bg-line" style={{ width: `${w * 100}%` }} />
                  <div className="h-2.5 rounded-full bg-line" style={{ width: `${w * 70}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="ed-lock-veil" aria-hidden="true" />
          <div className="relative -mt-6 text-center">
            <span className="ed-lock-badge">
              <LockIcon />
            </span>
            <p className="mt-3 font-serif text-[1.25rem] leading-tight">{t.lockedHeading}</p>
            <p className="mx-auto mt-1.5 max-w-[16rem] text-[0.875rem] text-mute">{t.lockedBody}</p>
            <Link href={upgradeHref} className="btn btn-sm mt-4 w-full">
              {t.lockedCta}
            </Link>
          </div>
        </div>
      ) : comments.length === 0 ? (
        <p className="px-5 pb-5 text-[0.9375rem] text-mute">{t.facultyEmpty}</p>
      ) : (
        <ul className="px-5 pb-2">
          {comments.map((c) => (
            <li key={c.id} className="border-t border-line py-4">
              <p className="relative pl-6 font-serif text-[1.0625rem] leading-snug">
                <span className="ed-quote" aria-hidden="true">
                  “
                </span>
                <span className="line-clamp-4">{c.body || copy.comments.photoOnly}</span>
              </p>
              <div className="mt-3 flex items-center gap-2.5 pl-6 text-[0.8125rem]">
                <span className="ed-initial" aria-hidden="true">
                  {(c.user.name ?? "F").charAt(0)}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{c.user.name ?? "Faculty"}</span>
                  <span className="block truncate text-mute">
                    {t.on}{" "}
                    <Link href={`/articles/${c.article.slug}#comments-h`} className="hover:text-tika">
                      {c.article.title}
                    </Link>
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="10" rx="1.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
  );
}
