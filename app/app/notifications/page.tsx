import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { Star } from "@/components/Decor";
import { SignInButton } from "@/components/AuthButtons";
import { AcceptRequest, BackArrow } from "@/components/NotificationBits";
import { PushToggle } from "@/components/PushToggle";
import { RENEW_LINK, collabText } from "@/content/brand-collabs";
import { canOpenApp, getViewer, sinceWhere, visibleSince } from "@/lib/access";
import { db } from "@/lib/db";
import { type FeedRow, type RequestState, buildFeed, displayName, placeInLink } from "@/lib/notification-feed";
import { photoUrl } from "@/lib/photo";
import { placePhotoUrl } from "@/lib/places/submissions";
import { redirect } from "next/navigation";

export const metadata = { title: "Notifications" };

// The AUTHORITY palette for this screen: cream, dark brown, gold (dark theme keeps the app's own).
const PAGE = "min-h-dvh bg-[#fcfbf0] text-[#2e1209] in-data-[app-theme=dark]:bg-paper in-data-[app-theme=dark]:text-ink";

function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-[#2e1209]/10 bg-[#fcfbf0]/95 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 backdrop-blur in-data-[app-theme=dark]:border-line in-data-[app-theme=dark]:bg-paper/95">
      <div className="mx-auto flex max-w-xl items-center gap-2">
        <BackArrow />
        <h1 className="font-serif text-[1.625rem] leading-none">Notifications</h1>
      </div>
    </header>
  );
}

/**
 * Notifications, Instagram-style: Today, This week, Earlier. One row per event (repeats
 * collapse), the person's name in bold, a muted "2h", and on the right the related place's photo
 * or an "Accept" button. Unread rows are tinted gold; opening the screen marks them read.
 * A member sees only what happened after they joined.
 */
export default async function NotificationsPage() {
  const viewer = await getViewer();
  if (!viewer || viewer.suspended) {
    return (
      <main className={PAGE}>
        <Header />
        <div className="mx-auto max-w-xl px-5 pt-10 text-center">
          <p className="font-serif text-[1.375rem]">Sign in to see your notifications.</p>
          <SignInButton callbackUrl="/app/notifications" className="btn mt-5 !rounded-full" />
        </div>
      </main>
    );
  }
  if (!canOpenApp(viewer)) redirect("/app/locked");

  const me = viewer.user.id;
  const items = await db.notification.findMany({
    // Only notifications from the member's current membership on (lib/access.ts visibleSince).
    where: { userId: me, ...sinceWhere(visibleSince(viewer)) },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { actor: { select: { id: true, name: true, image: true, photoUpdatedAt: true, role: true } } },
  });
  await db.notification.updateMany({ where: { userId: me, readAt: null }, data: { readAt: new Date() } });

  // Connection requests to me, as they stand now: the request rows follow them.
  const requesterIds = [...new Set(items.filter((n) => n.type === "connect.request" && n.actor).map((n) => n.actor!.id))];
  const connections = requesterIds.length
    ? await db.connection.findMany({ where: { addresseeId: me, requesterId: { in: requesterIds } }, select: { id: true, requesterId: true, status: true } })
    : [];
  const requests = new Map(connections.map((c) => [c.requesterId, c.status as RequestState]));
  const connectionIds = new Map(connections.map((c) => [c.requesterId, c.id]));

  // A small photo of the related place, on the right of place notifications.
  const placeIds = [...new Set(items.map((n) => placeInLink(n.link)?.osmId).filter((x): x is string => !!x))];
  const places = placeIds.length
    ? await db.place.findMany({ where: { osmId: { in: placeIds }, deletedAt: null }, select: { osmId: true, photos: { orderBy: [{ position: "asc" }, { createdAt: "asc" }], take: 1, select: { id: true } } } })
    : [];
  const thumbs = new Map(places.filter((p) => p.photos[0]).map((p) => [p.osmId, placePhotoUrl(p.photos[0].id)]));

  const groups = buildFeed(
    items.map((n) => ({ ...n, actor: n.actor ? { ...n.actor, image: photoUrl(n.actor) } : null })),
    requests,
  );

  return (
    <main className={PAGE}>
      <Header />
      <div className="mx-auto max-w-xl px-3 pt-2 pb-10">
        {groups.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full border-2 border-current/70">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
              </svg>
            </span>
            <p className="mt-4 font-serif text-[1.375rem]">No notifications yet</p>
            <p className="mt-1 text-[0.875rem] opacity-70">When members connect with you, message you, or the team replies, you&apos;ll see it here.</p>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.label} aria-labelledby={`g-${g.label}`} className="mt-3">
              <h2 id={`g-${g.label}`} className="px-2 pb-1 text-[1rem] font-semibold">
                {g.label}
              </h2>
              <ul>
                {g.rows.map((row) => (
                  <Row key={row.key} row={row} thumb={thumbs.get(placeInLink(row.link)?.osmId ?? "")} connectionId={row.acceptFrom ? connectionIds.get(row.acceptFrom) : undefined} />
                ))}
              </ul>
            </section>
          ))
        )}
        <div className="mt-6 rounded-2xl border border-[#2e1209]/10 p-5 in-data-[app-theme=dark]:border-line">
          <PushToggle />
        </div>
      </div>
    </main>
  );
}

function Row({ row, thumb, connectionId }: { row: FeedRow; thumb?: string; connectionId?: string }) {
  const team = !row.actor || row.actor.role === "ADMIN";
  return (
    <li className={`flex items-center gap-3 rounded-xl px-2 py-2.5 ${row.unread ? "bg-[#b07a14]/[0.09]" : ""}`}>
      {/* Tapping the row opens the related screen. */}
      <Link href={row.link} className="flex min-w-0 flex-1 items-center gap-3">
        {team ? (
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#b07a14]/40 bg-[#b07a14]/10">
            <Star className="h-5 w-5 text-[#b07a14]" />
          </span>
        ) : (
          <Avatar name={displayName(row.actor)} image={row.actor?.image ?? null} size={44} />
        )}
        <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug">
          {row.parts.map((p, i) => (p.bold ? <strong key={i} className="font-semibold">{p.text}</strong> : <span key={i}>{p.text}</span>))}{" "}
          <span className="whitespace-nowrap text-[#2e1209]/55 in-data-[app-theme=dark]:text-mute">{chatAgo(row.createdAt)}</span>
          {row.unread && <span className="sr-only"> (new)</span>}
        </span>
      </Link>
      {connectionId ? (
        <AcceptRequest connectionId={connectionId} name={displayName(row.actor)} />
      ) : row.link === RENEW_LINK ? (
        <Link href={RENEW_LINK} className="shrink-0 rounded-full bg-[#2e1209] px-3.5 py-1.5 text-[0.8125rem] font-semibold text-[#fcfbf0] in-data-[app-theme=dark]:bg-ink in-data-[app-theme=dark]:text-paper">
          {collabText.broadcast.renew}
        </Link>
      ) : thumb ? (
        <Link href={row.link} tabIndex={-1} aria-hidden="true" className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumb} alt="" loading="lazy" className="h-11 w-11 rounded-md object-cover" />
        </Link>
      ) : null}
    </li>
  );
}
