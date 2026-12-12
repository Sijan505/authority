import Link from "next/link";
import { fieldConfig } from "@/content/fields";
import { articlePhotoUrl } from "@/lib/article-photos";
import { cssVars } from "@/lib/css-vars";

export type ArticleSummary = {
  slug: string;
  title: string;
  excerpt: string;
  authorName: string;
  publishedAt: Date | null;
  field: { slug: string; name: string };
  photos?: { id: string }[];
};

/**
 * An article's cover photo for a card, filling the box given by className. The photo is decorative here
 * (the title sits beside it), so it has empty alt text, like the field artwork it replaces.
 */
export function CoverPhoto({ id, className = "", sizes }: { id: string; className?: string; sizes: string }) {
  const small = articlePhotoUrl(id, true);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={small}
      srcSet={`${small} 800w, ${articlePhotoUrl(id)} 1600w`}
      sizes={sizes}
      alt=""
      loading="lazy"
      decoding="async"
      className={`block bg-paper object-cover ${className}`}
    />
  );
}

export function formatDate(d: Date | null) {
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
}

/** A field's small, quiet tag: its own colour, tinted for light and dark backgrounds (.field-tag). */
export function FieldTag({ slug, name }: { slug: string; name: string }) {
  return (
    <span className="field-tag" style={cssVars({ "--tag": fieldConfig(slug).accent })}>
      {name}
    </span>
  );
}

export function ArticleCard({ article }: { article: ArticleSummary }) {
  return (
    <article className="flex h-full flex-col border-t border-gold/40 pt-5">
      {article.photos?.[0] && (
        <Link href={`/articles/${article.slug}`} tabIndex={-1} aria-hidden="true" className="mb-4 block">
          <CoverPhoto id={article.photos[0].id} sizes="(min-width: 768px) 33vw, 100vw" className="aspect-[16/10] w-full rounded" />
        </Link>
      )}
      <FieldTag slug={article.field.slug} name={article.field.name} />
      <h3 className="mt-3 text-2xl leading-snug font-medium text-brown">
        <Link href={`/articles/${article.slug}`} className="hover:underline hover:underline-offset-4">
          {article.title}
        </Link>
      </h3>
      <p className="mt-2 flex-1">{article.excerpt}</p>
      <p className="mt-3 text-sm text-ink/80">
        {article.authorName}
        {article.publishedAt && <> · {formatDate(article.publishedAt)}</>}
      </p>
    </article>
  );
}
