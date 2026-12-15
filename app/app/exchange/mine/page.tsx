import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { ExchangeLocked } from "@/components/ExchangeLocked";
import { DeletePostButton, ExchangeReportButton, RenewButton, RespondButtons, ShareContactButton } from "@/components/Exchange";
import { copy } from "@/content/copy";
import { hiddenUserIds, requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { canRenew, daysLeft, displayStatus, inExchange } from "@/lib/exchange";
import { photoUrl } from "@/lib/photo";

export const metadata = { title: copy.exchange.mine };

const person = { id: true, name: true, image: true, photoUpdatedAt: true } as const;
const contactOf = { ...person, contact: true, email: true } as const;

/** Contact details someone chose to share: their phone/contact line and a real email. */
function ContactCard({ who }: { who: { contact: string | null; email: string } }) {
  const t = copy.exchange;
  const email = who.email.endsWith(".invalid") ? null : who.email;
  if (!who.contact && !email) return <p className="text-[0.875rem] text-mute">{t.noContactOnFile}</p>;
  return (
    <div className="rounded-xl bg-gold-pale/50 p-3 text-[0.875rem]">
      <p className="font-medium">{t.theirContact}</p>
      {who.contact && <p className="mt-1 break-words">{who.contact}</p>}
      {email && (
        <p className="mt-0.5 break-words">
          <a href={`mailto:${email}`} className="link">
            {email}
          </a>
        </p>
      )}
    </div>
  );
}

/**
 * The member's side of The Exchange: their posts (status, rejection reason, expiry, renew)
 * with the interest requests each received (accept / decline), and the requests they sent.
 * Contact details appear only on accepted requests, and only once both people chose to share.
 */
export default async function MyExchange() {
  const viewer = await requireAppAccess();
  if (!inExchange(viewer)) return <ExchangeLocked />;
  const t = copy.exchange;
  const me = viewer.user.id;
  const hidden = await hiddenUserIds(me);
  const now = new Date();

  const [posts, sent] = await Promise.all([
    db.exchangePost.findMany({
      where: { userId: me },
      orderBy: { createdAt: "desc" },
      include: {
        field: { select: { name: true } },
        interests: {
          where: { senderId: { notIn: hidden } },
          orderBy: { createdAt: "desc" },
          include: { sender: { select: contactOf } },
        },
      },
    }),
    db.exchangeInterest.findMany({
      where: { senderId: me, post: { userId: { notIn: hidden } } },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { post: { select: { id: true, title: true, user: { select: contactOf } } } },
    }),
  ]);

  return (
    <main>
      <AppHeader label={t.name} title={t.mine}>
        <div className="mt-4">
          <Link href="/app/exchange/new" className="btn btn-sm !rounded-full">
            + {t.openToCollab}
          </Link>
        </div>
      </AppHeader>

      <div className="mx-auto max-w-xl space-y-8 px-5 pt-6 pb-10">
        <section aria-labelledby="my-posts">
          <h2 id="my-posts" className="mb-3 font-serif text-[1.375rem]">
            Your posts
          </h2>
          {posts.length === 0 ? (
            <div className="ed-card p-6 text-center text-mute">{t.empty}</div>
          ) : (
            <ul className="space-y-4">
              {posts.map((p) => {
                const status = displayStatus(p, now);
                const left = daysLeft(p.expiresAt, now);
                return (
                  <li key={p.id} className="ed-card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[0.75rem] font-medium tracking-[0.14em] text-tika uppercase">{p.field.name}</p>
                        <h3 className="mt-1 font-serif text-[1.125rem] leading-snug">{p.title}</h3>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[0.75rem] font-medium ${status === "APPROVED" ? "bg-[#2e9e5b] text-white" : status === "PENDING" ? "bg-gold-pale text-ink" : "bg-line text-ink"}`}>
                        {t.status[status]}
                      </span>
                    </div>

                    {status === "PENDING" && <p className="mt-2 text-[0.875rem] text-mute">{t.new.sent}</p>}
                    {status === "REJECTED" && p.rejectReason && (
                      <p className="mt-2 rounded-xl bg-[#fdf0ee] p-3 text-[0.875rem]">
                        <span className="font-medium">{t.rejectedBecause}:</span> {p.rejectReason}
                      </p>
                    )}
                    {(status === "APPROVED" || status === "EXPIRED") && (
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <span className="text-[0.875rem] text-mute">{t.expires(left)}</span>
                        {canRenew(p, now) && <RenewButton postId={p.id} />}
                      </div>
                    )}

                    {p.interests.length > 0 && (
                      <div className="mt-4 border-t border-line pt-3">
                        <h4 className="text-[0.875rem] font-medium">{t.requests}</h4>
                        <ul className="mt-2 space-y-3">
                          {p.interests.map((i) => (
                            <li key={i.id} className="space-y-2">
                              <div className="flex items-center gap-2.5">
                                <Avatar name={i.sender.name} image={photoUrl(i.sender)} size={32} />
                                <p className="min-w-0 flex-1 truncate text-[0.875rem]">
                                  <Link href={`/app/members/${i.sender.id}`} className="font-medium hover:underline">
                                    {i.sender.name}
                                  </Link>{" "}
                                  <span className="text-mute">· {chatAgo(i.createdAt, now)}</span>
                                </p>
                                {i.status !== "PENDING" && <span className="text-[0.75rem] text-mute">{t.requestStatus[i.status as "ACCEPTED" | "DECLINED"]}</span>}
                              </div>
                              {i.status === "PENDING" && <RespondButtons interestId={i.id} />}
                              {i.status === "ACCEPTED" && (
                                <div className="space-y-2">
                                  <Link href={`/app/messages/${i.sender.id}`} className="btn btn-sm !rounded-full">
                                    {t.openThread}
                                  </Link>
                                  <ShareContactButton interestId={i.id} shared={i.posterShares} />
                                  {i.posterShares && i.senderShares ? <ContactCard who={i.sender} /> : i.posterShares ? <p className="text-[0.8125rem] text-mute">{t.waitingForThem}</p> : null}
                                </div>
                              )}
                              <ExchangeReportButton targetType="interest" targetId={i.id} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {p.interests.length === 0 && status === "APPROVED" && <p className="mt-3 text-[0.8125rem] text-mute">{t.noRequests}</p>}

                    <div className="mt-3">
                      <DeletePostButton postId={p.id} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="my-sent">
          <h2 id="my-sent" className="mb-3 font-serif text-[1.375rem]">
            {t.yourRequests}
          </h2>
          {sent.length === 0 ? (
            <div className="ed-card p-6 text-center text-mute">{t.noRequests}</div>
          ) : (
            <ul className="ed-card divide-y divide-line">
              {sent.map((i) => (
                <li key={i.id} className="space-y-2 p-4">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={i.post.user.name} image={photoUrl(i.post.user)} size={32} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.9375rem] font-medium">{i.post.title}</p>
                      <p className="text-[0.8125rem] text-mute">
                        {i.post.user.name} · {t.requestStatus[i.status as "PENDING" | "ACCEPTED" | "DECLINED"]}
                      </p>
                    </div>
                  </div>
                  {i.status === "ACCEPTED" && (
                    <div className="space-y-2">
                      <Link href={`/app/messages/${i.post.user.id}`} className="btn btn-sm !rounded-full">
                        {t.openThread}
                      </Link>
                      <ShareContactButton interestId={i.id} shared={i.senderShares} />
                      {i.posterShares && i.senderShares ? <ContactCard who={i.post.user} /> : i.senderShares ? <p className="text-[0.8125rem] text-mute">{t.waitingForThem}</p> : null}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
