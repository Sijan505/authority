import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { MembersLocked } from "@/components/MembersLocked";
import { SocialSwitch } from "@/components/SocialSwitch";
import { LiveRefresh } from "@/components/social";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { groupUnread } from "@/lib/group";
import { activeMemberWhere, blockedIds } from "@/lib/social";

export const metadata = { title: "Messages" };

function GroupIcon({ size }: { size: number }) {
  return (
    <span className="ig-mine grid shrink-0 place-items-center rounded-full text-white" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="h-[45%] w-[45%]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2.5 20a5.5 5.5 0 0 1 11 0M15 14.5a5.5 5.5 0 0 1 6.5 5.5" />
      </svg>
    </span>
  );
}

const Dot = () => <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0095f6]" aria-hidden="true" />;

/** Conversations with connected members, latest first, with unread counts. */
export default async function MessagesPage() {
  const viewer = await requireAppAccess();
  const t = copy.social;
  if (viewer?.plan !== "PRO") {
    return (
      <main>
        <AppHeader label={copy.app.tabs.connect} title={t.messages}>
          <SocialSwitch active="messages" />
        </AppHeader>
        <MembersLocked signedIn={!!viewer} callbackUrl="/app/messages" />
      </main>
    );
  }
  const me = viewer.user.id;
  const hidden = await blockedIds(me);
  const connections = await db.connection.findMany({ where: { status: "ACCEPTED", OR: [{ requesterId: me }, { addresseeId: me }] } });
  const ids = connections.map((c) => (c.requesterId === me ? c.addresseeId : c.requesterId)).filter((id) => !hidden.includes(id));

  const [people, unread, groupLast, groupNew] = await Promise.all([
    db.user.findMany({ where: { id: { in: ids }, ...activeMemberWhere() }, select: { id: true, name: true, image: true, photoUpdatedAt: true } }),
    db.message.groupBy({ by: ["senderId"], where: { recipientId: me, readAt: null, senderId: { in: ids } }, _count: { _all: true } }),
    db.groupMessage.findFirst({
      where: { removedAt: null, OR: [{ kind: "join" }, { userId: { notIn: hidden } }] },
      orderBy: { createdAt: "desc" },
      select: { body: true, kind: true, createdAt: true, userId: true, user: { select: { name: true } } },
    }),
    groupUnread(me, viewer.user.groupReadAt),
  ]);
  const unreadBy = new Map(unread.map((u) => [u.senderId, u._count._all]));
  const last = await Promise.all(
    people.map((p) =>
      db.message.findFirst({
        where: { OR: [{ senderId: me, recipientId: p.id }, { senderId: p.id, recipientId: me }] },
        orderBy: { createdAt: "desc" },
        select: { body: true, createdAt: true, senderId: true },
      }),
    ),
  );
  const rows = people
    .map((p, i) => ({ ...p, last: last[i] }))
    .sort((a, b) => (b.last?.createdAt.getTime() ?? 0) - (a.last?.createdAt.getTime() ?? 0));

  const preview = (text: string, fromMe: boolean) => `${fromMe ? `${t.you}: ` : ""}${text}`;

  return (
    <main>
      <LiveRefresh every={8000} />
      <AppHeader label={copy.app.tabs.connect} title={t.messages}>
        <p className="mt-2 text-[0.875rem] text-mute">{t.messagesIntro}</p>
        <SocialSwitch active="messages" userId={me} />
      </AppHeader>
      <div className="mx-auto max-w-xl pt-5 pb-10">
        {/* Your connections as a row of photos; a ring marks unread messages. */}
        {rows.length > 0 && (
          <nav aria-label={t.connections} className="swipe-rail flex gap-4 overflow-x-auto px-5 pb-2">
            {rows.map((p) => {
              const n = unreadBy.get(p.id) ?? 0;
              return (
                <Link key={p.id} href={`/app/messages/${p.id}`} className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5">
                  <span className={`block rounded-full p-[2.5px] ${n ? "ig-ring" : "bg-line"}`}>
                    <span className="block rounded-full bg-ivory p-[2.5px]">
                      <Avatar name={p.name} image={photoUrl(p)} size={60} />
                    </span>
                  </span>
                  <span className="w-full truncate text-center text-[0.75rem]">{(p.name ?? "").split(" ")[0]}</span>
                </Link>
              );
            })}
          </nav>
        )}

        <div className="px-5">
          <h2 className="mt-4 mb-2 px-1 font-medium">{t.inbox}</h2>
          <ul className="ed-card divide-y divide-line overflow-hidden">
            <li>
              <Link href="/app/messages/group" className="flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-gold-pale/40">
                <GroupIcon size={56} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate ${groupNew ? "font-medium" : ""}`}>{copy.group.name}</span>
                  <span className={`flex min-w-0 gap-1 text-[0.875rem] ${groupNew ? "font-medium text-ink" : "text-mute"}`}>
                    <span className="truncate">
                      {!groupLast
                        ? copy.group.preview
                        : groupLast.kind === "join"
                          ? groupLast.body
                          : `${groupLast.userId === me ? t.you : (groupLast.user.name ?? "").split(" ")[0]}: ${groupLast.body}`}
                    </span>
                    {groupLast && <span className="shrink-0 text-mute">· {chatAgo(groupLast.createdAt)}</span>}
                  </span>
                </span>
                {groupNew > 0 && <Dot />}
              </Link>
            </li>
            {rows.map((p) => {
              const n = unreadBy.get(p.id) ?? 0;
              return (
                <li key={p.id}>
                  <Link href={`/app/messages/${p.id}`} className="flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-gold-pale/40">
                    <Avatar name={p.name} image={photoUrl(p)} size={56} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${n ? "font-medium" : ""}`}>{p.name}</span>
                      <span className={`flex min-w-0 gap-1 text-[0.875rem] ${n ? "font-medium text-ink" : "text-mute"}`}>
                        <span className="truncate">{p.last ? (n > 1 ? t.newMessages(n) : preview(p.last.body, p.last.senderId === me)) : t.write}</span>
                        {p.last && <span className="shrink-0 text-mute">· {chatAgo(p.last.createdAt)}</span>}
                      </span>
                    </span>
                    {n > 0 && <Dot />}
                  </Link>
                </li>
              );
            })}
          </ul>
          {rows.length === 0 && (
            <div className="ed-card mt-4 p-6 text-center">
              <p className="text-mute">{t.noMessages}</p>
              <Link href="/app/members" className="btn mt-4 w-full !rounded-full">
                {t.findMembers}
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
