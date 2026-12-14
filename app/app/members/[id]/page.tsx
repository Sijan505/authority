import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate } from "@/components/ArticleCard";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { BlockButton } from "@/components/community";
import { MembersLocked } from "@/components/MembersLocked";
import { ConnectButton, DisconnectButton } from "@/components/social";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { publishedWhere } from "@/lib/queries";
import { activeMemberWhere, blockedEitherWay, connectionBetween, relationOf } from "@/lib/social";

export const metadata = { title: "Member" };

/**
 * One member's profile. Every member sees their name, photo and published articles;
 * connected members and admins also see their city and member-since date, and only they
 * can message (sending is checked again in app/actions/social.ts). Only active members,
 * never blocked ones.
 */
export default async function MemberProfile({ params }: PageProps<"/app/members/[id]">) {
  const { id } = await params;
  const viewer = await requireAppAccess();
  const t = copy.social;
  const admin = viewer.isAdmin;
  if (viewer.plan !== "PRO" && !admin) {
    return (
      <main>
        <AppHeader label={t.members} />
        <MembersLocked signedIn={!!viewer} admin={false} callbackUrl={`/app/members/${id}`} />
      </main>
    );
  }
  if (id === viewer.user.id) {
    return (
      <main>
        <AppHeader label={t.members} title={viewer.user.name ?? ""} />
        <div className="mx-auto max-w-xl px-5 pt-8">
          <Link href="/app/account" className="link">
            {copy.app.tabs.account}
          </Link>
        </div>
      </main>
    );
  }

  const [person, blocked, c, iBlocked] = await Promise.all([
    db.user.findFirst({
      where: { id, ...activeMemberWhere() },
      select: { id: true, name: true, image: true, photoUpdatedAt: true, city: true, field: { select: { name: true } } },
    }),
    admin ? false : blockedEitherWay(viewer.user.id, id),
    admin ? null : connectionBetween(viewer.user.id, id),
    admin ? 0 : db.userBlock.count({ where: { blockerId: viewer.user.id, blockedId: id } }),
  ]);
  // Someone who blocked the viewer simply doesn't exist for them. If the viewer did
  // the blocking, show just enough to unblock.
  if (!person || (blocked && !iBlocked)) notFound();
  const relation = relationOf(viewer.user.id, c);
  // City and member-since are for connections and admins; articles are public anyway, so
  // every member sees them (not someone the viewer blocked).
  const full = admin || (relation === "connected" && !iBlocked);

  const [since, articles] = await Promise.all([
    full
      ? db.subscription.findFirst({ where: { userId: id, package: "PRO", status: "ACTIVE", startsAt: { not: null } }, orderBy: { startsAt: "asc" }, select: { startsAt: true } })
      : null,
    iBlocked
      ? []
      : db.article.findMany({
          where: { authorId: id, ...publishedWhere() },
          orderBy: { publishedAt: "desc" },
          take: 30,
          select: { id: true, slug: true, title: true, publishedAt: true },
        }),
  ]);

  return (
    <main>
      <AppHeader label={t.members} />
      <div className="mx-auto max-w-xl px-5 pb-10">
        <div className="-mt-10 flex flex-col items-center text-center">
          <Avatar name={person.name} image={photoUrl(person)} size={104} />
          <h1 className="mt-4 font-serif text-[2rem] leading-tight font-light">{person.name}</h1>
          {full ? (
            <>
              <p className="mt-1 text-mute">{person.city}</p>
              {since?.startsAt && (
                <p className="mt-2 text-[0.6875rem] tracking-[0.2em] text-tika uppercase">
                  {t.memberSince} {formatDate(since.startsAt)}
                </p>
              )}
            </>
          ) : (
            !iBlocked && <p className="mt-2 max-w-xs text-[0.9375rem] text-mute">{t.connectToSee}</p>
          )}

          {!iBlocked && (
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {admin ? (
                <Link href={`/app/messages/${person.id}`} className="btn">
                  {t.message}
                </Link>
              ) : relation === "connected" ? (
                <>
                  <Link href={`/app/messages/${person.id}`} className="btn">
                    {t.message}
                  </Link>
                  <span className="btn btn-alt pointer-events-none">✓ {t.connected}</span>
                </>
              ) : (
                <ConnectButton userId={person.id} relation={relation} connectionId={c?.id} size="lg" />
              )}
            </div>
          )}
        </div>

        {!iBlocked && (
          <section aria-labelledby="pa-h" className="mt-10">
            <h2 id="pa-h" className="px-1 font-serif text-[1.375rem]">
              {t.articles}
            </h2>
            {articles.length > 0 ? (
              <ul className="ed-card mt-3 divide-y divide-line overflow-hidden">
                {articles.map((a) => (
                  <li key={a.id}>
                    <Link href={`/articles/${a.slug}`} className="flex items-baseline justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-gold-pale/40">
                      <span className="min-w-0 truncate font-serif text-[1.0625rem]">{a.title}</span>
                      {a.publishedAt && <span className="shrink-0 text-[0.75rem] text-mute">{formatDate(a.publishedAt)}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ed-card mt-3 p-5 text-center text-mute">{t.noArticles}</p>
            )}
          </section>
        )}

        {!admin && (
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-line pt-5">
            {relation === "connected" && !iBlocked && <DisconnectButton userId={person.id} label={t.remove} confirm={`${t.remove}?`} />}
            <BlockButton userId={person.id} blocked={iBlocked > 0} />
          </div>
        )}
      </div>
    </main>
  );
}
