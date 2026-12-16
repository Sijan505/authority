import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { BlockButton } from "@/components/community";
import { MembersLocked } from "@/components/MembersLocked";
import { CardFace } from "@/components/MemberCard";
import { ProfileTabs, ShowCardButton } from "@/components/ProfileTabs";
import { ConnectButton, DisconnectButton } from "@/components/social";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { memberNumberOf } from "@/lib/app";
import { db } from "@/lib/db";
import { inExchange, visiblePostsWhere } from "@/lib/exchange";
import { resolveCity } from "@/lib/places/logic";
import type { CardData } from "@/lib/member-card";
import { photoUrl } from "@/lib/photo";
import { publishedWhere } from "@/lib/queries";
import { activeMemberWhere, blockedEitherWay, connectionBetween, relationOf } from "@/lib/social";

export const metadata = { title: "Member" };

/**
 * One member's profile: a card with their photo, name, field and buttons, then tabs for About
 * (their bio and recent articles), Open to collab (their live Exchange posts) and Places (places
 * they added). Every member sees those; connected members and admins also see their city and
 * member-since date and their membership card (front only, no QR), and only they can message (sending is checked again in app/actions/social.ts). Only active members,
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
      select: { id: true, name: true, image: true, photoUpdatedAt: true, city: true, bio: true, field: { select: { name: true } } },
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

  const [since, articles, number, collabs, places] = await Promise.all([
    full
      ? db.subscription.findFirst({ where: { userId: id, package: "PRO", status: "ACTIVE", startsAt: { not: null } }, orderBy: { startsAt: "asc" }, select: { startsAt: true } })
      : null,
    iBlocked
      ? []
      : db.article.findMany({
          where: { authorId: id, ...publishedWhere() },
          orderBy: { publishedAt: "desc" },
          take: 10,
          select: { id: true, slug: true, title: true, publishedAt: true, field: { select: { name: true } } },
        }),
    full ? memberNumberOf(id) : null,
    // Their Exchange posts that the viewer could read there anyway: same field, since they joined, live.
    iBlocked || !inExchange(viewer)
      ? []
      : visiblePostsWhere(viewer).then((where) =>
          db.exchangePost.findMany({
            where: { AND: [where, { userId: id }] },
          orderBy: { approvedAt: "desc" },
          take: 10,
          select: { id: true, title: true, description: true, field: { select: { name: true } } },
          }),
        ),
    iBlocked
      ? []
      : db.place.findMany({
          where: { addedById: id, isHidden: false },
          orderBy: { name: "asc" },
          take: 20,
          select: { id: true, osmId: true, section: true, city: true, name: true, typeLabel: true },
        }),
  ]);
  const p = t.profile;
  const meta = full ? [person.city, since?.startsAt ? `${t.memberSince} ${monthYear(since.startsAt)}` : null].filter(Boolean).join(" · ") : "";
  // The card face other members see: no QR (it proves membership) and no renewal date.
  const card: CardData = { name: person.name ?? "", photo: photoUrl(person), member: true, admin: false, number, validUntil: null, field: person.field?.name ?? null, qr: null };

  const about = (
    <>
      <h2 className="font-serif text-[1.375rem]">{p.about}</h2>
      {person.bio ? <p className="mt-2 text-[1rem] leading-relaxed whitespace-pre-line">{person.bio}</p> : <p className="mt-2 text-mute">{p.noAbout}</p>}
      {articles.length > 0 && (
        <>
          <h2 className="mt-7 font-serif text-[1.375rem]">{p.recentArticles}</h2>
          <ul className="mt-1 divide-y divide-line">
            {articles.map((a) => (
              <li key={a.id}>
                <Link href={`/articles/${a.slug}`} className="block py-3 transition-colors hover:text-tika">
                  <span className="block text-[1rem]">{a.title}</span>
                  <span className="mt-0.5 block text-[0.8125rem] text-mute">{[a.field?.name, a.publishedAt ? p.ago(a.publishedAt) : null].filter(Boolean).join(" · ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
  const collab =
    collabs.length > 0 ? (
      <ul className="divide-y divide-line">
        {collabs.map((x) => (
          <li key={x.id}>
            <Link href={`/app/exchange#post-${x.id}`} className="block py-3 transition-colors hover:text-tika">
              <span className="block text-[1rem]">{x.title}</span>
              <span className="mt-0.5 line-clamp-2 block text-[0.8125rem] text-mute">{x.description}</span>
              <span className="mt-1 block text-[0.75rem] tracking-[0.12em] text-tika uppercase">{x.field.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-mute">{p.noCollab}</p>
    );
  const placeList =
    places.length > 0 ? (
      <ul className="divide-y divide-line">
        {places.map((pl) => {
          const inner = (
            <>
              <span className="block text-[1rem]">{pl.name}</span>
              <span className="mt-0.5 block text-[0.8125rem] text-mute">{[pl.typeLabel, pl.city].filter(Boolean).join(" · ")}</span>
            </>
          );
          // Members browse places in their own city only, so places elsewhere are listed without a link.
          const opens = resolveCity(viewer.user.city, pl.city, viewer.isAdmin).city === pl.city;
          return (
            <li key={pl.id}>
              {opens ? (
                <Link href={`/app/places/${pl.section.toLowerCase()}/${pl.osmId}?city=${encodeURIComponent(pl.city)}`} className="block py-3 transition-colors hover:text-tika">
                  {inner}
                </Link>
              ) : (
                <div className="py-3">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="text-mute">{p.noPlaces}</p>
    );

  return (
    <main>
      <AppHeader label={t.members} />
      <div className="mx-auto max-w-xl px-4 pb-10">
        <article className="ed-card overflow-hidden">
          <div className="flex flex-col items-center px-5 pt-7 pb-6 text-center">
            <Avatar name={person.name} image={photoUrl(person)} size={88} />
            <h1 className="mt-3 font-serif text-[1.875rem] leading-tight">{person.name}</h1>
            {meta && <p className="mt-1 text-[0.9375rem] text-mute">{meta}</p>}
            {!full && !iBlocked && <p className="mt-1 max-w-xs text-[0.875rem] text-mute">{t.connectToSee}</p>}
            {person.field && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <span className="rounded-md border border-line bg-paper px-2.5 py-1 text-[0.8125rem]">{person.field.name}</span>
              </div>
            )}

            {!iBlocked && (
              <div className="mt-5 flex w-full gap-3">
                {full ? (
                  <>
                    <Link href={`/app/messages/${person.id}`} className="btn min-w-0 flex-1 !rounded-lg">
                      {t.message}
                    </Link>
                    <ShowCardButton label={p.showCard} closeLabel={p.close}>
                      <div className="member-card relative aspect-[1.586] w-full overflow-hidden">
                        <CardFace card={card} />
                      </div>
                    </ShowCardButton>
                  </>
                ) : (
                  <div className="w-full">
                    <ConnectButton userId={person.id} relation={relation} connectionId={c?.id} size="lg" full />
                  </div>
                )}
              </div>
            )}
          </div>

          {!iBlocked && (
            <ProfileTabs
              tabs={[
                { key: "about", label: p.about, content: about },
                { key: "collab", label: p.collab, content: collab },
                { key: "places", label: p.places, content: placeList },
              ]}
            />
          )}
        </article>

        {!admin && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {relation === "connected" && !iBlocked && <DisconnectButton userId={person.id} label={t.remove} confirm={`${t.remove}?`} />}
            <BlockButton userId={person.id} blocked={iBlocked > 0} />
          </div>
        )}
      </div>
    </main>
  );
}

/** "January 2027", in Nepal time. */
const monthYear = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Asia/Kathmandu" });
