import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow, Lede, Wrap } from "@/components/Sections";
import { copy } from "@/content/copy";
import { getViewer } from "@/lib/access";
import { db } from "@/lib/db";
import { inExchange, liveWhere } from "@/lib/exchange";

export const metadata: Metadata = { title: copy.exchange.name, description: copy.exchange.guestIntro };

/**
 * The Exchange for guests: what members are looking for, as titles and fields only.
 * No names, descriptions or photos: those are for members, in the app.
 */
export default async function PublicExchange() {
  const t = copy.exchange;
  const [viewer, posts] = await Promise.all([
    getViewer(),
    db.exchangePost.findMany({
      where: liveWhere(),
      orderBy: { approvedAt: "desc" },
      take: 60,
      select: { id: true, title: true, field: { select: { name: true } } },
    }),
  ]);
  const member = inExchange(viewer);

  return (
    <main>
      <section className="pt-20 pb-12 md:pt-28">
        <Wrap>
          <Eyebrow>{t.openToCollab}</Eyebrow>
          <h1 className="text-[clamp(2.75rem,8vw,5.5rem)] leading-[1] font-light">{t.name}</h1>
          <Lede className="mt-8 max-w-[48ch]">{t.guestIntro}</Lede>
          <div className="mt-8">
            <Link href={member ? "/app/exchange" : "/dashboard/membership"} className="btn">
              {member ? `Open ${t.name}` : copy.app.join.cta}
            </Link>
          </div>
        </Wrap>
      </section>
      <section className="pb-24">
        <Wrap>
          {posts.length === 0 ? (
            <p className="text-mute">{t.emptyField}</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {posts.map((p) => (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-5">
                  <span className="font-serif text-[1.375rem] leading-snug">{p.title}</span>
                  <span className="text-[0.8125rem] tracking-[0.14em] text-tika uppercase">{p.field.name}</span>
                </li>
              ))}
            </ul>
          )}
        </Wrap>
      </section>
    </main>
  );
}
