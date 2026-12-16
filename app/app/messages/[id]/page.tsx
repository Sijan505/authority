import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { bubbleClass, Divider, ForwardedLabel, groupReactions, layoutThread, ReplyQuote, RunTime } from "@/components/chat";
import { MembersLocked } from "@/components/MembersLocked";
import { MessagePhoto } from "@/components/MessagePhoto";
import { LiveRefresh, MessageComposer, MessageMenu, Reactions, ScrollToEnd } from "@/components/social";
import { AppHeader } from "@/components/AppHeader";
import { copy } from "@/content/copy";
import { requireAppAccess, sinceWhere, visibleSince } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { activeMemberWhere, adminHasWritten, adminUserWhere, areConnected, blockedEitherWay } from "@/lib/social";

export const metadata = { title: "Conversation" };

/**
 * A private conversation. Members talk with their connections, and with an admin who has written
 * to them; admins can open a conversation with any active member. Opening it marks their messages read.
 */
export default async function ConversationPage({ params }: PageProps<"/app/messages/[id]">) {
  const { id } = await params;
  const viewer = await requireAppAccess();
  const t = copy.social;
  const admin = viewer.isAdmin;
  if (viewer.plan !== "PRO" && !admin) {
    return (
      <main>
        <AppHeader label={t.messages} />
        <MembersLocked signedIn={!!viewer} admin={false} callbackUrl={`/app/messages/${id}`} />
      </main>
    );
  }
  const me = viewer.user.id;
  const select = { id: true, name: true, image: true, photoUpdatedAt: true } as const;
  // Admins talk to any active member. A member talks to a member, or to an admin who wrote to them.
  const [member, team] = await Promise.all([
    db.user.findFirst({ where: { id, ...activeMemberWhere() }, select }),
    admin ? null : adminHasWritten(id, me).then((ok) => (ok ? db.user.findFirst({ where: { id, ...adminUserWhere() }, select }) : null)),
  ]);
  const person = member ?? team;
  const [connected, blocked] = admin || team ? [true, false] : await Promise.all([areConnected(me, id), blockedEitherWay(me, id)]);
  if (!person || blocked || id === me) notFound();

  const since = visibleSince(viewer);
  const recent = await db.message.findMany({
    // Only messages from the viewer's current membership on (lib/access.ts visibleSince).
    where: { OR: [{ senderId: me, recipientId: id }, { senderId: id, recipientId: me }], ...sinceWhere(since) },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      photo: { select: { id: true, width: true, height: true } },
      replyTo: { select: { id: true, body: true, senderId: true, createdAt: true, photo: { select: { id: true } } } },
      reactions: { select: { emoji: true, userId: true } },
    },
  });
  const messages = recent.reverse();
  const thread = layoutThread(messages.map((m) => ({ ...m, author: m.senderId })));
  // "Seen" goes under your newest message they've read, as long as it's your latest message.
  const lastMine = [...messages].reverse().find((m) => m.senderId === me);
  const lastSeenId = lastMine?.readAt ? lastMine.id : null;
  // "You replied to Asha", "Asha replied to you", "Asha replied to themselves"…
  const replyLabel = (mine: boolean, toMine: boolean) =>
    t.repliedTo(mine ? t.you : (person?.name ?? ""), toMine ? (mine ? t.yourself : t.youLower) : mine ? (person?.name ?? "") : t.themselves);

  // Reading the conversation clears its unread messages and its notification.
  await Promise.all([
    db.message.updateMany({ where: { senderId: id, recipientId: me, readAt: null }, data: { readAt: new Date() } }),
    db.notification.updateMany({ where: { userId: me, actorId: id, type: "message", readAt: null }, data: { readAt: new Date() } }),
  ]);

  return (
    <main className="chat-main">
      <LiveRefresh />
      <header className="app-header sticky top-0 z-20 border-b border-line px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 text-ink">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <Link href="/app/messages" aria-label={t.messages} className="grid h-11 w-11 place-items-center text-xl">
            ‹
          </Link>
          {team ? (
            <span className="flex min-w-0 items-center gap-3">
              <Avatar name={person.name} image={photoUrl(person)} size={40} />
              <span className="min-w-0">
                <span className="block truncate font-serif text-[1.125rem]">{person.name}</span>
                <span className="block text-[0.6875rem] tracking-[0.2em] text-tika uppercase">{t.team}</span>
              </span>
            </span>
          ) : (
            <Link href={`/app/members/${person.id}`} className="flex min-w-0 items-center gap-3">
              <Avatar name={person.name} image={photoUrl(person)} size={40} />
              <span className="min-w-0">
                <span className="block truncate font-serif text-[1.125rem]">{person.name}</span>
              </span>
            </Link>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-xl px-4 pt-4">
        <p className="mb-4 text-center text-xs text-mute">{team || admin ? t.teamPrivacy : t.privacy}</p>
        <ol>
          {thread.map(({ m, divider, pos, endsRun }) => {
            const mine = m.senderId === me;
            return (
              <li key={m.id} id={`m-${m.id}`} className={pos === "single" || pos === "first" || m.replyTo || m.forwarded ? "mt-3" : "mt-0.5"}>
                {divider && <Divider at={m.createdAt} />}
                <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
                  {!mine && <span className="w-7 shrink-0">{endsRun && <Avatar name={person.name} image={photoUrl(person)} size={28} />}</span>}
                  <MessageMenu
                    kind="dm"
                    messageId={m.id}
                    body={m.body}
                    sentAt={m.createdAt.toISOString()}
                    mine={mine}
                    author={person.name ?? ""}
                    canReply={connected}
                    canForward
                    canReact
                    myReaction={m.reactions.find((r) => r.userId === me)?.emoji ?? null}
                    className="max-w-[75%]"
                  >
                    {m.forwarded && <ForwardedLabel mine={mine} label={t.forwarded} />}
                    {m.replyTo && (
                      <ReplyQuote
                        mine={mine}
                        label={replyLabel(mine, m.replyTo.senderId === me)}
                        original={m.replyTo && !(since && m.replyTo.createdAt < since) ? { id: m.replyTo.id, body: m.replyTo.body, photo: !!m.replyTo.photo } : null}
                        goneLabel={t.originalGone}
                        photoLabel={t.photoPreview}
                      />
                    )}
                    {m.photo && <MessagePhoto kind="dm" photo={m.photo} from={mine ? viewer.user.name : person.name} mine={mine} />}
                    {m.body && <p className={`${bubbleClass(mine, pos)} break-words whitespace-pre-line ${m.photo ? "mt-1" : ""}`}>{m.body}</p>}
                    <Reactions kind="dm" messageId={m.id} mine={mine} list={groupReactions(m.reactions, me)} />
                  </MessageMenu>
                </div>
                {endsRun && (
                  <div className={mine ? "" : "pl-9"}>
                    <RunTime at={m.createdAt} mine={mine} edited={!!m.editedAt} seen={mine && m.id === lastSeenId} editedLabel={t.edited} seenLabel={t.seen} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <ScrollToEnd count={messages.length} />
      </div>

      {connected ? (
        <MessageComposer to={person.id} />
      ) : (
        <div className="app-composer fixed inset-x-0 z-30 border-t border-line bg-ivory px-4 py-4 text-center text-sm text-mute">
          {t.connectFirst}{" "}
          <Link href={`/app/members/${person.id}`} className="link">
            {person.name}
          </Link>
        </div>
      )}
    </main>
  );
}
