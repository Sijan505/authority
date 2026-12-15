import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { bubbleClass, Divider, layoutThread, RunTime } from "@/components/chat";
import { LOGO_PATH } from "@/components/Decor";
import { MessagePhoto } from "@/components/MessagePhoto";
import { LiveRefresh, MessageMenu, ScrollToEnd } from "@/components/social";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { ConciergeComposer } from "./Composer";

export const metadata = { title: "Request Desk" };

const tone: Record<string, string> = {
  NEW: "bg-gold-pale text-mute",
  IN_PROGRESS: "bg-tika/10 text-tika",
  DONE: "bg-ink text-ivory",
  DECLINED: "bg-gold-pale text-mute",
};

function TeamAvatar() {
  return (
    <span className="grid h-7 w-7 place-items-center rounded-full border border-gold/40 bg-gold-pale">
      <svg viewBox="0 0 48 48" className="h-3.5 w-3.5 text-tika" fill="none" aria-hidden="true">
        <path d={LOGO_PATH} stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** One Request Desk request as a conversation between the member and the team. */
export default async function ConciergeThread({ params }: PageProps<"/app/concierge/[id]">) {
  const { id } = await params;
  const viewer = await requireAppAccess();
  if (!viewer) redirect("/app/concierge");
  const t = copy.app.concierge;

  const request = await db.conciergeRequest.findUnique({
    where: { id },
    include: { messages: { orderBy: { createdAt: "asc" }, include: { photo: { select: { id: true, width: true, height: true } } } } },
  });
  if (!request || request.userId !== viewer.user.id) notFound();

  // Opening the conversation clears its unread mark and its notifications.
  if (request.memberUnread) await db.conciergeRequest.update({ where: { id }, data: { memberUnread: false } });
  await db.notification.updateMany({ where: { userId: viewer.user.id, link: `/app/concierge/${id}`, readAt: null }, data: { readAt: new Date() } });

  const thread = layoutThread(request.messages.map((m) => ({ ...m, author: m.fromTeam ? "team" : "member" })));
  const meta = [request.city, request.date, request.people ? `${request.people} ${request.people === 1 ? "person" : "people"}` : null].filter(Boolean).join(" · ");

  return (
    <main className="chat-main">
      <LiveRefresh every={6000} />
      <header className="app-header sticky top-0 z-20 border-b border-line px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 text-ink">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <Link href="/app/concierge" aria-label={t.eyebrow} className="grid h-11 w-11 place-items-center text-xl">
            ‹
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[0.625rem] tracking-[0.24em] text-mute uppercase">{t.eyebrow}</p>
            <p className="truncate font-serif text-[1.125rem]">{request.category}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[0.75rem] font-medium ${tone[request.status]}`}>{t.status[request.status]}</span>
        </div>
      </header>

      <div className="mx-auto max-w-xl px-4 pt-4">
        <ol>
          {/* The original request opens the conversation. */}
          <li>
            <Divider at={request.createdAt} />
            <div className="flex justify-end">
              <MessageMenu kind="concierge" messageId={request.id} body={request.details} sentAt={request.createdAt.toISOString()} mine readOnly className="max-w-[80%]">
                <div className={bubbleClass(true, "single")}>
                  <p className="text-[0.75rem] font-medium opacity-80">{t.yourRequest}</p>
                  <p className="mt-0.5 break-words whitespace-pre-line">{request.details}</p>
                  {meta && <p className="mt-1.5 text-[0.75rem] opacity-80">{meta}</p>}
                </div>
              </MessageMenu>
            </div>
            <RunTime at={request.createdAt} mine editedLabel={t.edited} seenLabel={copy.social.seen} />
          </li>
          {thread.map(({ m, divider, pos, endsRun }) => {
            const mine = !m.fromTeam;
            const startsRun = pos === "single" || pos === "first";
            return (
              <li key={m.id} className={startsRun ? "mt-3" : "mt-0.5"}>
                {divider && <Divider at={m.createdAt} />}
                {!mine && startsRun && <p className="mb-1 pl-9 text-[0.75rem] font-medium text-tika">{t.team}</p>}
                <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
                  {!mine && <span className="w-7 shrink-0">{endsRun && <TeamAvatar />}</span>}
                  <MessageMenu kind="concierge" messageId={m.id} body={m.body} sentAt={m.createdAt.toISOString()} mine={mine} readOnly={!mine} className="max-w-[75%]">
                    {m.photo && <MessagePhoto kind="concierge" photo={m.photo} from={mine ? viewer.user.name : copy.social.team} mine={mine} />}
                    {m.body && <p className={`${bubbleClass(mine, pos)} break-words whitespace-pre-line ${m.photo ? "mt-1" : ""}`}>{m.body}</p>}
                  </MessageMenu>
                </div>
                {endsRun && (
                  <div className={mine ? "" : "pl-9"}>
                    <RunTime at={m.createdAt} mine={mine} edited={!!m.editedAt} editedLabel={t.edited} seenLabel={copy.social.seen} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {request.messages.length === 0 && <p className="mt-6 text-center text-sm text-mute">{t.waiting}</p>}
        <ScrollToEnd count={request.messages.length} />
      </div>

      {request.repliesLocked ? (
        <p className="app-composer fixed inset-x-0 z-30 bg-ivory/95 px-4 py-4 text-center text-sm text-mute backdrop-blur">{t.lockedReplies}</p>
      ) : (
        <ConciergeComposer requestId={request.id} />
      )}
    </main>
  );
}
