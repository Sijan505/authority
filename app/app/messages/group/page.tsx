import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { GroupHeaderLogo } from "@/components/GroupLogo";
import { bubbleClass, Divider, ForwardedLabel, groupReactions, layoutThread, MessageText, ReplyQuote, RunTime } from "@/components/chat";
import { MembersLocked } from "@/components/MembersLocked";
import { MessagePhoto } from "@/components/MessagePhoto";
import { LiveRefresh, MessageComposer, MessageMenu, Reactions, ScrollToEnd } from "@/components/social";
import { copy } from "@/content/copy";
import { requireAppAccess, sinceWhere, visibleSince } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { blockedIds } from "@/lib/social";

export const metadata = { title: "Members' group" };

/**
 * The group chat every active member is in. New members appear here with a join
 * notice when their first membership is activated (lib/group.ts). Messages from
 * people the viewer blocked, or who blocked them, are left out; join notices stay.
 */
export default async function GroupChatPage() {
  const viewer = await requireAppAccess();
  const t = copy.group;
  if (viewer?.plan !== "PRO") {
    return (
      <main>
        <AppHeader label={copy.social.messages} title={t.name} />
        <MembersLocked signedIn={!!viewer} admin={!!viewer?.isAdmin} callbackUrl="/app/messages/group" />
      </main>
    );
  }
  const me = viewer.user.id;
  const hidden = await blockedIds(me);
  const recent = await db.groupMessage.findMany({
    // Nothing posted before the viewer joined (lib/access.ts visibleSince), join notices included.
    where: { OR: [{ kind: "join" }, { userId: { notIn: hidden } }], ...sinceWhere(visibleSince(viewer)) },
    orderBy: { createdAt: "desc" },
    take: 150,
    include: {
      user: { select: { id: true, name: true, image: true, photoUpdatedAt: true } },
      photo: { select: { id: true, width: true, height: true } },
      replyTo: { select: { id: true, body: true, userId: true, removedAt: true, user: { select: { name: true } }, photo: { select: { id: true } } } },
      reactions: { select: { emoji: true, userId: true } },
    },
  });
  const messages = recent.reverse();
  // Names of everyone @mentioned on screen, to show their mentions in bold.
  const mentionIds = [...new Set(messages.flatMap((m) => m.mentionIds))].filter((id) => id !== "everyone");
  const mentioned = new Map([
    ["everyone", "everyone"],
    ...(mentionIds.length ? (await db.user.findMany({ where: { id: { in: mentionIds } }, select: { id: true, name: true } })).map((u) => [u.id, u.name ?? ""] as [string, string]) : []),
  ]);
  const s = copy.social;
  const first = (name: string | null) => (name ?? "").trim().split(/\s+/)[0] || "";
  // "You replied to Asha", "Asha replied to you", "Asha replied to themselves"…
  const replyLabel = (m: (typeof messages)[number]) => {
    const r = m.replyTo!;
    const mine = m.userId === me;
    const from = mine ? s.you : first(m.user.name);
    const to = r.userId === me ? (mine ? s.yourself : s.youLower) : r.userId === m.userId ? s.themselves : first(r.user.name);
    return s.repliedTo(from, to);
  };
  const thread = layoutThread(messages.map((m) => ({ ...m, author: m.userId, joins: m.kind === "message" })));

  // Opening the group clears its unread count.
  await db.user.update({ where: { id: me }, data: { groupReadAt: new Date() } });

  return (
    <main className="chat-main">
      <LiveRefresh />
      {/* Always cream, in the light and dark app themes, so the brown-and-gold logo keeps its colours.
          The top padding clears the iPhone status bar and notch (viewport-fit=cover, app/layout.tsx). */}
      <header
        className="sticky top-0 z-20 border-b border-line px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3"
        style={{ background: "#fcfbf0", color: "#2e1209" }}
      >
        <div className="mx-auto flex max-w-xl items-center gap-2">
          <Link href="/app/messages" aria-label={copy.social.messages} className="grid h-11 w-11 shrink-0 place-items-center text-xl">
            ‹
          </Link>
          <h1 className="min-w-0">
            <GroupHeaderLogo />
          </h1>
        </div>
      </header>

      <div className="mx-auto max-w-xl px-4 pt-4">
        <p className="mb-4 text-center text-xs text-mute">{t.privacy}</p>
        {messages.length === 0 && <p className="py-10 text-center text-mute">{t.empty}</p>}
        <ol>
          {thread.map(({ m, divider, pos, endsRun }) => {
            const mine = m.userId === me;
            const startsRun = pos === "single" || pos === "first";
            return (
              <li key={m.id} id={`m-${m.id}`} className={startsRun || m.replyTo || m.forwarded ? "mt-3" : "mt-0.5"}>
                {divider && <Divider at={m.createdAt} />}
                {m.kind === "join" ? (
                  <div className="my-3 flex justify-center">
                    <Link
                      href={`/app/members/${m.userId}`}
                      className="flex items-center gap-2 rounded-full bg-gold-pale/60 py-1.5 pr-4 pl-1.5 text-[0.8125rem] text-ink"
                    >
                      <Avatar name={m.user.name} image={photoUrl(m.user)} size={26} />
                      <span>{m.removedAt ? t.removed : m.body}</span>
                    </Link>
                  </div>
                ) : (
                  <>
                    {/* Their name once, above the first bubble of a run. */}
                    {!mine && startsRun && (
                      <p className="mb-1 pl-11 text-[0.75rem] text-mute">
                        <span className="font-medium text-ink">{m.user.name}</span>
                      </p>
                    )}
                    <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
                      {!mine && (
                        <span className="w-9 shrink-0">
                          {endsRun && (
                            <Link href={`/app/members/${m.userId}`} aria-label={m.user.name ?? ""}>
                              <Avatar name={m.user.name} image={photoUrl(m.user)} size={28} />
                            </Link>
                          )}
                        </span>
                      )}
                      <MessageMenu
                        kind="group"
                        messageId={m.id}
                        body={m.body}
                        sentAt={m.createdAt.toISOString()}
                        mine={mine && !m.removedAt}
                        canCopy={!m.removedAt}
                        canRemove={viewer.isAdmin && !m.removedAt}
                        author={first(m.user.name)}
                        canReply={!m.removedAt}
                        canForward={!m.removedAt}
                        canReact={!m.removedAt}
                        myReaction={m.reactions.find((r) => r.userId === me)?.emoji ?? null}
                        className="max-w-[75%]"
                      >
                        {!m.removedAt && m.forwarded && <ForwardedLabel mine={mine} label={s.forwarded} />}
                        {!m.removedAt && m.replyTo && (
                          <ReplyQuote
                            mine={mine}
                            label={replyLabel(m)}
                            original={m.replyTo.removedAt || hidden.includes(m.replyTo.userId) ? null : { id: m.replyTo.id, body: m.replyTo.body, photo: !!m.replyTo.photo }}
                            goneLabel={s.originalGone}
                            photoLabel={s.photoPreview}
                          />
                        )}
                        {!m.removedAt && m.photo && <MessagePhoto kind="group" photo={m.photo} from={m.user.name} mine={mine} />}
                        {(m.removedAt || m.body) && (
                          <p className={`${bubbleClass(mine, pos)} break-words whitespace-pre-line ${m.removedAt ? "italic opacity-60" : ""} ${!m.removedAt && m.photo ? "mt-1" : ""}`}>
                            {m.removedAt ? t.removed : <MessageText body={m.body} names={m.mentionIds.map((id) => mentioned.get(id) ?? "")} />}
                          </p>
                        )}
                        {!m.removedAt && <Reactions kind="group" messageId={m.id} mine={mine} list={groupReactions(m.reactions, me)} />}
                      </MessageMenu>
                    </div>
                    {endsRun && (
                      <div className={mine ? "" : "pl-11"}>
                        <RunTime at={m.createdAt} mine={mine} edited={!!m.editedAt && !m.removedAt} editedLabel={copy.social.edited} seenLabel={copy.social.seen} />
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ol>
        <ScrollToEnd count={messages.length} />
      </div>

      <MessageComposer />
    </main>
  );
}
