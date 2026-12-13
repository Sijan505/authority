import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { EventsTeaser } from "@/components/EventsTeaser";
import { MembersLocked } from "@/components/MembersLocked";
import { SocialSwitch } from "@/components/SocialSwitch";
import { LiveRefresh } from "@/components/social";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { groupUnread } from "@/lib/group";
import { activeMemberWhere, adminUserWhere, adminsWhoWrote, blockedIds } from "@/lib/social";

export const metadata = { title: "Messages" };

/** The members' group crest: the wordmark's initial in a gold seal. */
function GroupCrest({ size }: { size: number }) {
  return (
    <span className="au-crest grid shrink-0 place-items-center rounded-full font-serif" style={{ width: size, height: size, fontSize: size * 0.44 }} aria-hidden="true">
      A
    </span>
  );
}

/** Unread count in a small gold pill. */
const Count = ({ n }: { n: number }) => (
  <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-tika px-1.5 text-[0.6875rem] font-semibold text-ivory tabular-nums">
    {n > 9 ? "9+" : n}
    <span className="sr-only"> {copy.social.newLabel}</span>
  </span>
);

/**
 * Conversations, latest first, with unread counts: a member's connections and any admin who wrote
 * to them; for an admin, every member they have talked with. Only members see the group room.
 */
export default async function MessagesPage() {
  const viewer = await requireAppAccess();
  const t = copy.social;
  const admin = viewer.isAdmin;
  if (viewer.plan !== "PRO" && !admin) {
    return (
      <main>
        <AppHeader label={copy.app.tabs.connect} title={t.messages}>
          <SocialSwitch active="messages" />
        </AppHeader>
        <MembersLocked signedIn={!!viewer} admin={false} callbackUrl="/app/messages" />
      </main>
    );
  }
  const me = viewer.user.id;
  const hidden = admin ? [] : await blockedIds(me);
  let ids: string[];
  let teamIds: string[] = [];
  if (admin) {
    // Everyone the admin has written to or heard from.
    const [to, from] = await Promise.all([
      db.message.findMany({ where: { senderId: me }, distinct: ["recipientId"], select: { recipientId: true } }),
      db.message.findMany({ where: { recipientId: me }, distinct: ["senderId"], select: { senderId: true } }),
    ]);
    ids = [...new Set([...to.map((m) => m.recipientId), ...from.map((m) => m.senderId)])];
  } else {
    const connections = await db.connection.findMany({ where: { status: "ACCEPTED", OR: [{ requesterId: me }, { addresseeId: me }] } });
    ids = connections.map((c) => (c.requesterId === me ? c.addresseeId : c.requesterId)).filter((id) => !hidden.includes(id));
    teamIds = await adminsWhoWrote(me);
  }
  const peopleWhere = admin
    ? { id: { in: ids }, ...activeMemberWhere() }
    : { OR: [{ id: { in: ids }, ...activeMemberWhere() }, { id: { in: teamIds }, ...adminUserWhere() }] };
  ids = [...ids, ...teamIds];

  const [people, unread, groupLast, groupNew, memberCount, faces] = await Promise.all([
    db.user.findMany({ where: peopleWhere, select: { id: true, name: true, image: true, photoUpdatedAt: true } }),
    db.message.groupBy({ by: ["senderId"], where: { recipientId: me, readAt: null, senderId: { in: ids } }, _count: { _all: true } }),
    db.groupMessage.findFirst({
      where: { removedAt: null, OR: [{ kind: "join" }, { userId: { notIn: hidden } }] },
      orderBy: { createdAt: "desc" },
      select: { body: true, kind: true, createdAt: true, userId: true, user: { select: { name: true } }, photo: { select: { id: true } } },
    }),
    groupUnread(me, viewer.user.groupReadAt),
    db.user.count({ where: activeMemberWhere() }),
    // A few recent members' photos for the group card.
    db.user.findMany({
      where: { ...activeMemberWhere(), id: { notIn: hidden }, image: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: { id: true, name: true, image: true, photoUpdatedAt: true },
    }),
  ]);
  const unreadBy = new Map(unread.map((u) => [u.senderId, u._count._all]));
  const last = await Promise.all(
    people.map((p) =>
      db.message.findFirst({
        where: { OR: [{ senderId: me, recipientId: p.id }, { senderId: p.id, recipientId: me }] },
        orderBy: { createdAt: "desc" },
        select: { body: true, createdAt: true, senderId: true, photo: { select: { id: true } } },
      }),
    ),
  );
  const rows = people
    .map((p, i) => ({ ...p, last: last[i] }))
    .sort((a, b) => (b.last?.createdAt.getTime() ?? 0) - (a.last?.createdAt.getTime() ?? 0));

  const preview = (text: string, fromMe: boolean) => `${fromMe ? `${t.you}: ` : ""}${text}`;
  // A message that is only a photo shows as "📷 Photo" in the list.
  const textOf = (m: { body: string; photo: { id: string } | null }) => m.body || (m.photo ? `📷 ${t.photoPreview}` : "");

  return (
    <main>
      <LiveRefresh every={8000} />
      <AppHeader label={copy.app.tabs.connect} title={t.messages}>
        <p className="mt-2 text-[0.875rem] text-mute">{admin ? t.adminMessagesIntro : t.messagesIntro}</p>
        <SocialSwitch active="messages" userId={me} />
      </AppHeader>
      <div className="mx-auto max-w-xl px-5 pt-6 pb-10">
        {/* Coming up on the members' calendar: the next dinners, launches and meet-ups. */}
        <EventsTeaser userId={me} />
        {/* Authority Members: the group room for every member, set apart as a featured card. */}
        {!admin && (
          <Link href="/app/messages/group" className="au-group ed-card ed-lift group relative block overflow-hidden p-5">
            <div className="flex items-start gap-4">
              <GroupCrest size={56} />
              <div className="min-w-0 flex-1">
                <p className="ed-kicker text-tika">{t.groupKicker}</p>
                <h2 className="mt-1 font-serif text-[1.375rem] leading-tight">{copy.group.name}</h2>
                <p className="mt-0.5 text-[0.8125rem] text-mute">{copy.group.intro}</p>
              </div>
              {groupNew > 0 ? <Count n={groupNew} /> : <span className="mt-1 text-mute transition-transform group-hover:translate-x-0.5" aria-hidden="true">→</span>}
            </div>
            <div className="mt-4 flex items-center gap-3 border-t border-line pt-3.5">
              {faces.length > 0 && (
                <span className="flex shrink-0 -space-x-2.5" aria-hidden="true">
                  {faces.map((f) => (
                    <span key={f.id} className="rounded-full ring-2 ring-paper">
                      <Avatar name={f.name} image={photoUrl(f)} size={26} />
                    </span>
                  ))}
                </span>
              )}
              <span className={`min-w-0 flex-1 truncate text-[0.875rem] ${groupNew ? "font-medium text-ink" : "text-mute"}`}>
                {!groupLast
                  ? copy.group.preview
                  : groupLast.kind === "join"
                    ? groupLast.body
                    : `${groupLast.userId === me ? t.you : (groupLast.user.name ?? "").split(" ")[0]}: ${textOf(groupLast)}`}
              </span>
              <span className="shrink-0 text-[0.75rem] text-mute tabular-nums">{groupLast ? chatAgo(groupLast.createdAt) : t.memberCount(memberCount)}</span>
            </div>
          </Link>
        )}

        {/* Private messages: one-to-one conversations with connections. */}
        <section aria-labelledby="dm-h" className={admin ? "" : "mt-8"}>
          <div className="mb-3 flex items-baseline justify-between px-1">
            <h2 id="dm-h" className="font-serif text-[1.375rem]">
              {t.privateMessages}
            </h2>
            <span className="flex items-center gap-1.5 text-[0.75rem] text-mute">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
                <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
              </svg>
              {t.privateNote}
            </span>
          </div>

          {/* Your connections as a row of photos; a gold ring marks unread messages. */}
          {rows.length > 0 && (
            <nav aria-label={t.connections} className="swipe-rail -mx-5 mb-4 flex gap-3.5 overflow-x-auto px-5 pb-1">
              {rows.map((p) => {
                const n = unreadBy.get(p.id) ?? 0;
                return (
                  <Link key={p.id} href={`/app/messages/${p.id}`} className="flex w-16 shrink-0 flex-col items-center gap-1.5">
                    <span className={`block rounded-full p-[2px] ${n ? "au-ring" : "bg-line"}`}>
                      <span className="block rounded-full bg-ivory p-[2px]">
                        <Avatar name={p.name} image={photoUrl(p)} size={54} />
                      </span>
                    </span>
                    <span className={`w-full truncate text-center text-[0.75rem] ${n ? "font-medium text-ink" : "text-mute"}`}>{(p.name ?? "").split(" ")[0]}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          {rows.length > 0 ? (
            <ul className="ed-card divide-y divide-line overflow-hidden">
              {rows.map((p) => {
                const n = unreadBy.get(p.id) ?? 0;
                return (
                  <li key={p.id}>
                    <Link
                      href={`/app/messages/${p.id}`}
                      className={`relative flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-gold-pale/40 ${n ? "bg-gold-pale/25" : ""}`}
                    >
                      {n > 0 && <span className="absolute inset-y-3 left-0 w-[3px] rounded-r bg-tika" aria-hidden="true" />}
                      <Avatar name={p.name} image={photoUrl(p)} size={50} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className={`truncate font-serif text-[1.0625rem] ${n ? "font-medium" : ""}`}>
                            {p.name}
                            {teamIds.includes(p.id) && <span className="ml-2 align-middle text-[0.625rem] tracking-[0.18em] text-tika uppercase">{t.team}</span>}
                          </span>
                          {p.last && <span className={`shrink-0 text-[0.75rem] tabular-nums ${n ? "font-medium text-tika" : "text-mute"}`}>{chatAgo(p.last.createdAt)}</span>}
                        </span>
                        <span className="mt-0.5 flex items-center justify-between gap-3">
                          <span className={`truncate text-[0.875rem] ${n ? "font-medium text-ink" : "text-mute"}`}>
                            {p.last ? (n > 1 ? t.newMessages(n) : preview(textOf(p.last), p.last.senderId === me)) : <em className="not-italic text-tika">{t.write}</em>}
                          </span>
                          {n > 0 && <Count n={n} />}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="ed-card p-7 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-gold-pale text-tika">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z" />
                </svg>
              </span>
              <p className="mt-3 text-mute">{t.noMessages}</p>
              <Link href="/app/members" className="btn mt-4 w-full !rounded-full">
                {t.findMembers}
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
