import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { bubbleClass, Divider, layoutThread, RunTime } from "@/components/chat";
import { MembersLocked } from "@/components/MembersLocked";
import { LiveRefresh, MessageComposer, MessageMenu, ScrollToEnd } from "@/components/social";
import { AppHeader } from "@/components/AppHeader";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { activeMemberWhere, areConnected, blockedEitherWay } from "@/lib/social";

export const metadata = { title: "Conversation" };

/** A private conversation with one connected member. Opening it marks their messages read. */
export default async function ConversationPage({ params }: PageProps<"/app/messages/[id]">) {
  const { id } = await params;
  const viewer = await requireAppAccess();
  const t = copy.social;
  if (viewer?.plan !== "PRO") {
    return (
      <main>
        <AppHeader label={t.messages} />
        <MembersLocked signedIn={!!viewer} callbackUrl={`/app/messages/${id}`} />
      </main>
    );
  }
  const me = viewer.user.id;
  const [person, connected, blocked] = await Promise.all([
    db.user.findFirst({ where: { id, ...activeMemberWhere() }, select: { id: true, name: true, image: true, photoUpdatedAt: true, field: { select: { name: true } } } }),
    areConnected(me, id),
    blockedEitherWay(me, id),
  ]);
  if (!person || blocked || id === me) notFound();

  const recent = await db.message.findMany({
    where: { OR: [{ senderId: me, recipientId: id }, { senderId: id, recipientId: me }] },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const messages = recent.reverse();
  const thread = layoutThread(messages.map((m) => ({ ...m, author: m.senderId })));
  // "Seen" goes under your newest message they've read, as long as it's your latest message.
  const lastMine = [...messages].reverse().find((m) => m.senderId === me);
  const lastSeenId = lastMine?.readAt ? lastMine.id : null;

  // Reading the conversation clears its unread messages and its notification.
  await Promise.all([
    db.message.updateMany({ where: { senderId: id, recipientId: me, readAt: null }, data: { readAt: new Date() } }),
    db.notification.updateMany({ where: { userId: me, actorId: id, type: "message", readAt: null }, data: { readAt: new Date() } }),
  ]);

  return (
    <main className="pb-24">
      <LiveRefresh />
      <header className="app-header sticky top-0 z-20 border-b border-line px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 text-ink">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <Link href="/app/messages" aria-label={t.messages} className="grid h-11 w-11 place-items-center text-xl">
            ‹
          </Link>
          <Link href={`/app/members/${person.id}`} className="flex min-w-0 items-center gap-3">
            <Avatar name={person.name} image={photoUrl(person)} size={40} />
            <span className="min-w-0">
              <span className="block truncate font-serif text-[1.125rem]">{person.name}</span>
              <span className="block truncate text-xs text-mute">{person.field?.name}</span>
            </span>
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-xl px-4 pt-4">
        <p className="mb-4 text-center text-xs text-mute">{t.privacy}</p>
        <ol>
          {thread.map(({ m, divider, pos, endsRun }) => {
            const mine = m.senderId === me;
            return (
              <li key={m.id} className={pos === "single" || pos === "first" ? "mt-3" : "mt-0.5"}>
                {divider && <Divider at={m.createdAt} />}
                <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
                  {!mine && <span className="w-7 shrink-0">{endsRun && <Avatar name={person.name} image={photoUrl(person)} size={28} />}</span>}
                  <MessageMenu kind="dm" messageId={m.id} body={m.body} sentAt={m.createdAt.toISOString()} mine={mine} className="max-w-[75%]">
                    <p className={`${bubbleClass(mine, pos)} break-words whitespace-pre-line`}>{m.body}</p>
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
