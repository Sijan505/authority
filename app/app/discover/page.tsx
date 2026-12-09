import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { EditorialArticleCard } from "@/components/editorial";
import { copy } from "@/content/copy";
import { fieldConfig } from "@/content/fields";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { latestArticles } from "@/lib/editorial";
import { listFields } from "@/lib/queries";

export const metadata = { title: "Discover" };

/** Every published article, the member's own field first; ?field= narrows it to one field. */
export default async function DiscoverPage({ searchParams }: PageProps<"/app/discover">) {
  const viewer = await requireAppAccess();
  const t = copy.app.discover;
  const ed = copy.editorial;
  const slug = (await searchParams).field;
  const [field, fields] = await Promise.all([typeof slug === "string" ? db.field.findUnique({ where: { slug } }) : null, listFields()]);
  const articles = await latestArticles({ fieldId: field?.id, take: 30 });
  const own = viewer.user.fieldId;
  const sorted = field || !own ? articles : [...articles.filter((x) => x.fieldId === own), ...articles.filter((x) => x.fieldId !== own)];

  return (
    <main>
      <AppHeader label={t.heading} title={field?.name ?? viewer.user.field?.name ?? copy.nav.articles} />
      <div className="mx-auto max-w-xl px-5 pt-6 pb-10">
        <nav aria-label={ed.fields} className="swipe-rail -mx-5 flex gap-2 overflow-x-auto px-5">
          <Link href="/app/discover" aria-current={field ? undefined : "page"} className="ed-nav-link shrink-0 !px-3 !py-1 text-[0.8125rem]">
            {ed.allFields}
          </Link>
          {fields.map((f) => (
            <Link
              key={f.id}
              href={`/app/discover?field=${f.slug}`}
              aria-current={field?.id === f.id ? "page" : undefined}
              className="ed-nav-link shrink-0 !px-3 !py-1 text-[0.8125rem]"
            >
              <span className="ed-dot" style={{ "--tag": fieldConfig(f.slug).accent } as React.CSSProperties} aria-hidden="true" />
              {f.name}
            </Link>
          ))}
        </nav>
        <p className="mt-5 text-mute">{t.intro}</p>
        {sorted.length === 0 ? (
          <p className="mt-8">{t.empty}</p>
        ) : (
          <ul className="mt-6 space-y-3">
            {sorted.map((x) => (
              <li key={x.id}>
                <EditorialArticleCard article={x} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
