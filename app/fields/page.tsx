import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Container, PageHeading } from "@/components/Decor";
import { copy } from "@/content/copy";
import { fieldConfig } from "@/content/fields";
import { db } from "@/lib/db";
import { listFields, publishedWhere } from "@/lib/queries";

export const metadata: Metadata = { title: copy.fields.heading, alternates: { canonical: "/fields" } };

/**
 * Every field, from the same list the article form's Field menu uses, with its number of
 * published articles. Open to everyone, signed in or not. A field with nothing published yet
 * still shows, without a link.
 */
export default async function FieldsPage() {
  await connection(); // counts change as articles are published: render on each visit
  const t = copy.fields;
  const [fields, counts] = await Promise.all([
    listFields(),
    db.article.groupBy({ by: ["fieldId"], where: publishedWhere(), _count: { _all: true } }),
  ]);
  const countOf = (id: string) => counts.find((c) => c.fieldId === id)?._count._all ?? 0;

  return (
    <Container>
      <PageHeading title={t.heading} intro={t.intro} />

      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((f) => {
          const cfg = fieldConfig(f.slug);
          const n = countOf(f.id);
          const inner = (
            <>
              <span className="block h-1 w-12 rounded-full" style={{ background: cfg.accent }} aria-hidden="true" />
              <span className="mt-4 block text-2xl font-medium text-brown">{f.name}</span>
              <span className="mt-2 block flex-1">{cfg.heroText}</span>
              <span className={`mt-4 block text-sm ${n ? "text-tika" : "text-mute"}`}>{t.count(n)}</span>
            </>
          );
          return (
            <li key={f.id}>
              {n ? (
                <Link href={`/fields/${f.slug}`} className="card flex h-full flex-col transition-colors hover:bg-gold-pale">
                  {inner}
                </Link>
              ) : (
                <div className="card flex h-full flex-col opacity-75">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Container>
  );
}
