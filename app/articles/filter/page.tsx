import { connection } from "next/server";
import { ArticleFilterPage } from "@/components/ArticleFilter";
import { filterFields, readArticleFilter } from "@/lib/article-filter-server";

export const metadata = { title: "Filter articles" };

/** The full Articles filter: search, "Only show my fields", and every field to tick. Saved on this device. */
export default async function ArticleFilterRoute() {
  await connection();
  const { fields, total } = await filterFields();
  const initial = await readArticleFilter(fields.map((f) => f.slug));
  return (
    <main>
      <ArticleFilterPage fields={fields} initial={initial} total={total} />
    </main>
  );
}
