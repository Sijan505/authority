import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { Star } from "@/components/Decor";
import { SignInButton } from "@/components/AuthButtons";
import { PushToggle } from "@/components/PushToggle";
import { copy } from "@/content/copy";
import { requireAppAccess, sinceWhere, visibleSince } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";

export const metadata = { title: "Notifications" };

const dayKey = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: "Asia/Kathmandu" });
const WEEK_MS = 7 * 86_400_000;

// A small badge on each photo says what kind of notice it is.
const BADGE: Record<string, { cls: string; d: string }> = {
  message: { cls: "ig-mine", d: "M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z" },
  mention: { cls: "ig-mine", d: "M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM15.5 12v1.5a2.5 2.5 0 0 0 5 0V12a8.5 8.5 0 1 0-3.5 6.9" },
  "group.reply": { cls: "ig-mine", d: "M10 7.5 4.5 12l5.5 4.5M5 12h9a5.5 5.5 0 0 1 5.5 5.5" },
  "article.new": { cls: "bg-tika", d: "M6 4.5h9l3 3v12H6zM9 11h6M9 14.5h6" },
  "forum.new": { cls: "bg-ink", d: "M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3zM8 9.5h8M8 12h5" },
  "forum.reply": { cls: "bg-ink", d: "M10 7.5 4.5 12l5.5 4.5M5 12h9a5.5 5.5 0 0 1 5.5 5.5" },
  "exchange.live": { cls: "bg-tika", d: "M7 7.5h11l-3-3M17 16.5H6l3 3" },
  "connect.request": { cls: "bg-tika", d: "M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" },
  "connect.accepted": { cls: "bg-[#2e9e5b]", d: "M5 12.5l4.5 4.5L19 7.5" },
  "concierge.reply": { cls: "bg-ink", d: "M12 3l2.4 5.6L20 9.3l-4.3 3.9 1.2 5.8L12 16.1 7.1 19l1.2-5.8L4 9.3l5.6-.7z" },
  "concierge.member_reply": { cls: "bg-ink", d: "M12 3l2.4 5.6L20 9.3l-4.3 3.9 1.2 5.8L12 16.1 7.1 19l1.2-5.8L4 9.3l5.6-.7z" },
  "event.new": { cls: "bg-tika", d: "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4.5M15.5 4v4.5" },
  "problem.new": { cls: "bg-error", d: "M12 4l9 16H3zM12 10v4M12 17h.01" },
  "problem.resolved": { cls: "bg-[#2e9e5b]", d: "M5 12.5l4.5 4.5L19 7.5" },
  "exchange.new": { cls: "bg-tika", d: "M7 7.5h11l-3-3M17 16.5H6l3 3" },
  "exchange.approved": { cls: "bg-[#2e9e5b]", d: "M5 12.5l4.5 4.5L19 7.5" },
  "exchange.rejected": { cls: "bg-error", d: "M6 6l12 12M18 6L6 18" },
  "exchange.interest": { cls: "bg-tika", d: "M7 7.5h11l-3-3M17 16.5H6l3 3" },
  "exchange.accepted": { cls: "bg-[#2e9e5b]", d: "M5 12.5l4.5 4.5L19 7.5" },
  "exchange.declined": { cls: "bg-ink", d: "M7 7.5h11l-3-3M17 16.5H6l3 3" },
};

function Badge({ type }: { type: string }) {
  const b = BADGE[type];
  if (!b) return null;
  return (
    <span className={`absolute -right-0.5 -bottom-0.5 grid h-[22px] w-[22px] place-items-center rounded-full border-2 border-ivory text-white ${b.cls}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d={b.d} />
      </svg>
    </span>
  );
}

/** The notice with the person's name in bold, Instagram-style. */
function NoticeText({ name, type, text }: { name: string | null | undefined; type: string; text: string }) {
  if (name && (type === "message" || type === "mention" || type === "group.reply" || type === "forum.reply")) {
    return (
      <>
        <span className="font-medium">{name}</span> {text.charAt(0).toLowerCase() + text.slice(1)}
      </>
    );
  }
  if (name && text.startsWith(name)) {
    return (
      <>
        <span className="font-medium">{name}</span>
        {text.slice(name.length)}
      </>
    );
  }
  return <>{text}</>;
}

/** Recent notifications, newest first. Opening the screen marks them read. */
export default async function NotificationsPage() {
  const viewer = await requireAppAccess();
  const t = copy.social;
  if (!viewer) {
    return (
      <main>
        <AppHeader label={t.notifications} title={t.notifications} />
        <div className="mx-auto max-w-xl px-5 pt-8">
          <SignInButton label={copy.app.guest.signIn} callbackUrl="/app/notifications" className="btn" />
        </div>
      </main>
    );
  }

  const items = await db.notification.findMany({
    // Only notifications from the member's current membership on (lib/access.ts visibleSince).
    where: { userId: viewer.user.id, ...sinceWhere(visibleSince(viewer)) },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { actor: { select: { id: true, name: true, image: true, photoUpdatedAt: true } } },
  });
  await db.notification.updateMany({ where: { userId: viewer.user.id, readAt: null }, data: { readAt: new Date() } });

  // Unread first ("New"), then today, this week and earlier.
  const now = new Date();
  const groups = [
    { label: t.newLabel, list: items.filter((n) => !n.readAt) },
    { label: t.today, list: items.filter((n) => n.readAt && dayKey(n.createdAt) === dayKey(now)) },
    { label: t.thisWeek, list: items.filter((n) => n.readAt && dayKey(n.createdAt) !== dayKey(now) && now.getTime() - n.createdAt.getTime() < WEEK_MS) },
    { label: t.earlier, list: items.filter((n) => n.readAt && now.getTime() - n.createdAt.getTime() >= WEEK_MS) },
  ].filter((g) => g.list.length > 0);

  return (
    <main>
      <AppHeader label={t.notifications} title={t.notifications} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-10">
        {items.length === 0 ? (
          <div className="ed-card px-6 py-12 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full border-2 border-ink/80">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
              </svg>
            </span>
            <p className="mt-4 font-serif text-[1.375rem]">{t.noNotifications}</p>
            <p className="mt-1 text-[0.875rem] text-mute">{t.noNotificationsHint}</p>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.label} className="mb-6">
              <h2 className="mb-1 px-1 font-medium">{g.label}</h2>
              <ul>
                {g.list.map((n) => {
                  const action = n.type === "message" ? t.reply : n.type === "connect.request" ? t.view : t.openShort;
                  return (
                    <li key={n.id}>
                      <Link href={n.link} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-gold-pale/50">
                        <span className="relative shrink-0">
                          {n.actor ? (
                            <Avatar name={n.actor.name} image={photoUrl(n.actor)} size={48} />
                          ) : (
                            <span className="grid h-12 w-12 place-items-center rounded-full border border-gold/40 bg-gold-pale">
                              <Star className="h-5 w-5 text-tika" />
                            </span>
                          )}
                          <Badge type={n.type} />
                        </span>
                        <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug">
                          <NoticeText name={n.actor?.name} type={n.type} text={n.text} />{" "}
                          <span className="whitespace-nowrap text-mute">{chatAgo(n.createdAt)}</span>
                        </span>
                        <span className={`shrink-0 rounded-lg px-3 py-1.5 text-[0.8125rem] font-medium ${n.type === "connect.request" ? "bg-tika text-ivory" : "bg-gold-pale text-ink"}`}>
                          {action}
                        </span>
                        {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-tika" aria-label={t.newLabel} />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
        <div className="ed-card mt-4 p-5">
          <PushToggle />
        </div>
      </div>
    </main>
  );
}
