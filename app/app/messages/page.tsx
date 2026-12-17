import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { BarIcon, ConnectHeader, SectionHead, barIconClass, listClass, sectionLinkClass } from "@/components/ConnectHeader";
import { MembersLocked } from "@/components/MembersLocked";
import { AcceptRequest } from "@/components/NotificationBits";
import { LiveRefresh } from "@/components/social";
import { copy } from "@/content/copy";
import { requireAppAccess, sinceWhere, visibleSince } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { groupUnread } from "@/lib/group";
import { activeMemberWhere, adminUserWhere, adminsWhoWrote, blockedIds } from "@/lib/social";

export const metadata = { title: "Messages" };

/** Unread count in a small gold pill. */
const Count = ({ n, className = "" }: { n: number; className?: string }) => (
  <span className={`inline-grid h-5 min-w-5 place-items-center rounded-full bg-tika px-1.5 text-[0.6875rem] font-bold text-white tabular-nums ${className}`}>
    {n > 9 ? "9+" : n}
    <span className="sr-only"> {copy.social.newLabel}</span>
  </span>
);

const PEN = "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4";

/**
 * Conversations, latest first, with unread counts: a member's connections and any admin who wrote
 * to them; for an admin, every member they have talked with. Members and admins both see the group room.
 * Members also see requests waiting for an answer.
 */
export default async function MessagesPage() {
  const viewer = await requireAppAccess();
  const t = copy.social;
  const admin = viewer.isAdmin;
  if (viewer.plan !== "PRO" && !admin) {
    return (
      <main>
        <ConnectHeader title={t.messages} active="messages" />
        <MembersLocked signedIn={!!viewer} admin={false} callbackUrl="/app/messages" />
      </main>
    );
  }
  const me = viewer.user.id;
  // Nothing sent before the member joined shows anywhere here (lib/access.ts visibleSince).
  const since = visibleSince(viewer);
  const fromSince = sinceWhere(since);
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
    teamIds = await adminsWhoWrote(me, since);
  }
  const peopleWhere = admin
    ? { id: { in: ids }, ...activeMemberWhere() }
    : { OR: [{ id: { in: ids }, ...activeMemberWhere() }, { id: { in: teamIds }, ...adminUserWhere() }] };
  ids = [...ids, ...teamIds];

  const [people, unread, groupNew, requests] = await Promise.all([
    db.user.findMany({ where: peopleWhere, select: { id: true, name: true, image: true, photoUpdatedAt: true } }),
    db.message.groupBy({ by: ["senderId"], where: { recipientId: me, readAt: null, senderId: { in: ids }, ...fromSince }, _count: { _all: true } }),
    groupUnread(me, viewer.user.groupReadAt, since),
    // Requests waiting for this member's answer (admins don't connect).
    admin
      ? []
      : db.connection.findMany({
          where: { addresseeId: me, status: "PENDING", requesterId: { notIn: hidden }, requester: { OR: [activeMemberWhere(), adminUserWhere()] } },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: { id: true, requester: { select: { id: true, name: true, image: true, photoUpdatedAt: true, role: true, field: { select: { name: true } } } } },
        }),
  ]);
  const unreadBy = new Map(unread.map((u) => [u.senderId, u._count._all]));
  const last = await Promise.all(
    people.map((p) =>
      db.message.findFirst({
        where: { OR: [{ senderId: me, recipientId: p.id }, { senderId: p.id, recipientId: me }], ...fromSince },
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
    <main className="pb-10">
      <LiveRefresh every={8000} />
      <ConnectHeader
        title={t.messages}
        active="messages"
        userId={me}
        action={
          <Link href={admin ? "/app/members" : "/app/members?tab=connected"} className={barIconClass}>
            <BarIcon d={PEN} label={t.findMembers} />
          </Link>
        }
      />

      <div className="mx-auto max-w-xl px-4">
        {/* The members' room: every member and the team, as a dark card. */}
        <Link href="/app/messages/group" className="group mt-4 flex items-center gap-3 rounded-[14px] bg-[#2e1209] px-4 py-3.5 text-white">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#d9a441]/20 text-[1.125rem] text-[#d9a441]" aria-hidden="true">
            ★
          </span>
          <b className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">{copy.group.name}</b>
          {groupNew > 0 ? (
            <Count n={groupNew} className="!bg-[#d9a441] !text-[#2e1209]" />
          ) : (
            <span className="text-[#d9a441] transition-transform group-hover:translate-x-0.5" aria-hidden="true">
              →
            </span>
          )}
        </Link>

        {/* Private messages: one-to-one conversations with connections. */}
        <section aria-labelledby="dm-h">
          <SectionHead id="dm-h" title={t.privateMessages} />
          {rows.length > 0 ? (
            <ul className={listClass}>
              {rows.map((p) => {
                const n = unreadBy.get(p.id) ?? 0;
                return (
                  <li key={p.id}>
                    <Link href={`/app/messages/${p.id}`} className="flex min-h-16 items-center gap-3 px-3.5 py-3 transition-colors hover:bg-gold-pale/30">
                      <Avatar name={p.name} image={photoUrl(p)} size={40} tone={n ? "dark" : "light"} />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[0.9375rem] font-semibold">
                          {p.name}
                          {teamIds.includes(p.id) && <span className="ml-2 align-middle text-[0.625rem] font-medium tracking-[0.18em] text-tika uppercase">{t.team}</span>}
                        </b>
                        <span className={`mt-0.5 block truncate text-[0.8125rem] ${n ? "font-medium text-ink" : "text-mute"}`}>
                          {p.last ? (n > 1 ? t.newMessages(n) : preview(textOf(p.last), p.last.senderId === me)) : <em className="text-tika not-italic">{t.write}</em>}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1 self-start pt-0.5 text-[0.75rem] text-mute/80 tabular-nums">
                        {p.last && chatAgo(p.last.createdAt)}
                        {n > 0 && <Count n={n} />}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-[14px] bg-paper p-6 text-center shadow-[0_0_0_0.5px_var(--color-line)]">
              <p className="font-semibold">{t.noMessages}</p>
              <Link href="/app/members" className="mt-4 inline-flex h-9 items-center rounded-[9px] bg-ink px-4 text-[0.8125rem] font-semibold text-ivory">
                {t.findMembers}
              </Link>
            </div>
          )}
        </section>

        {/* Requests waiting for an answer. */}
        {requests.length > 0 && (
          <section aria-labelledby="rq-h">
            <SectionHead
              id="rq-h"
              title={t.tabs.requests}
              link={
                <Link href="/app/members?tab=requests" className={sectionLinkClass}>
                  {copy.social.seeAllShort}
                </Link>
              }
            />
            <ul className={listClass}>
              {requests.map(({ id, requester: r }) => {
                const team = r.role === "ADMIN";
                return (
                  <li key={id} className="flex min-h-16 items-center gap-3 px-3.5 py-3">
                    <Avatar name={r.name} image={photoUrl(r)} size={40} />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[0.9375rem] font-semibold">{r.name}</b>
                      <span className="mt-0.5 block truncate text-[0.8125rem] text-mute">{[team ? t.team : r.field?.name, t.wantsToConnect.toLowerCase()].filter(Boolean).join(" · ")}</span>
                    </span>
                    <AcceptRequest
                      connectionId={id}
                      name={r.name ?? ""}
                      className="inline-flex h-8 items-center rounded-[9px] bg-gold-pale px-3.5 text-[0.8125rem] font-semibold text-ink disabled:opacity-60"
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
