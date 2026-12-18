import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { SignInButton } from "@/components/AuthButtons";
import { AdminLocked } from "@/components/MembersLocked";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { BlockButton, PostForm, ReportButton } from "@/components/community";
import { copy } from "@/content/copy";
import { hiddenUserIds, memberFieldWhere, requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { PostPhoto } from "@/components/PostPhoto";
import { photoUrl } from "@/lib/photo";
import { listFields, publishedWhere } from "@/lib/queries";
import { siteUrl } from "@/lib/site-url";

export const metadata = { title: "Forum" };

const userSelect = { id: true, name: true, image: true, photoUpdatedAt: true } as const;

/**
 * The member's field discussion as a social feed: a composer, then posts with the author's
 * photo, a thread line down to the replies, Reply, and Report / Block under ⋯.
 * Members only, scoped to their field, hiding members blocked either way.
 */
export default async function ForumPage({ searchParams }: PageProps<"/app/forum">) {
  const viewer = await requireAppAccess();
  const t = copy.discussion;
  const member = viewer.plan === "PRO" && viewer.onboarded && (viewer.staff || !!viewer.user.fieldId);

  if (!member) {
    const f = copy.app.forum;
    return (
      <main>
        <AppHeader label={copy.app.tabs.forum} title={copy.discussion.heading} />
        <div className="mx-auto max-w-xl px-5 pt-8 pb-10">
          <div className="ed-card p-6 text-center">
            <h2 className="font-serif text-[1.5rem]">{f.lockedHeading}</h2>
            <p className="mx-auto mt-2 max-w-xs text-mute">{viewer?.isAdmin ? copy.app.adminLocked : f.lockedBody}</p>
            <div className="mt-5">
              {viewer?.isAdmin ? (
                <AdminLocked />
              ) : viewer ? (
                <Link href="/dashboard/membership" className="btn w-full !rounded-full">
                  {copy.app.join.cta}
                </Link>
              ) : (
                <SignInButton label={copy.app.guest.signIn} callbackUrl="/app/forum" className="btn w-full !rounded-full" />
              )}
            </div>
          </div>
        </div>
      </main>
    );
  }

  const me = viewer.user.id;
  // "Share to Forum" on an article: start the post with its title and link.
  const share = (await searchParams).share;
  const shared =
    typeof share === "string" && /^[a-z0-9-]{1,120}$/.test(share) ? await db.article.findFirst({ where: { slug: share, ...publishedWhere() }, select: { title: true, slug: true } }) : null;
  const hidden = await hiddenUserIds(me);
  // Admins see every field's feed, each post tagged with its field.
  const [posts, fields] = await Promise.all([
    db.discussionPost.findMany({
      where: { ...memberFieldWhere(viewer), parentId: null, userId: { notIn: hidden } },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        user: { select: userSelect },
        field: { select: { name: true } },
        photo: { select: { id: true, width: true, height: true } },
        replies: { where: { userId: { notIn: hidden } }, orderBy: { createdAt: "asc" }, include: { user: { select: userSelect }, photo: { select: { id: true, width: true, height: true } } } },
      },
    }),
    viewer.staff ? listFields() : Promise.resolve([]),
  ]);

  type Item = (typeof posts)[number] | (typeof posts)[number]["replies"][number];

  /** One post or reply: name, time, body and the ⋯ menu. */
  const Body = ({ item }: { item: Item }) => (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-[0.9375rem]">
          <Link href={`/app/members/${item.user.id}`} className="font-medium hover:underline">
            {item.user.name}
          </Link>{" "}
          <span className="text-mute">
            {viewer.staff && "field" in item && `· ${item.field.name} `}· {chatAgo(item.createdAt)}
          </span>
        </p>
        {!item.removedAt && item.user.id !== me && (
          <details className="relative shrink-0">
            <summary aria-label={t.more} className="-mt-1 grid h-8 w-8 cursor-pointer list-none place-items-center rounded-full text-mute hover:bg-gold-pale [&::-webkit-details-marker]:hidden">
              ⋯
            </summary>
            <div className="ed-card absolute right-0 z-10 mt-1 w-56 space-y-2 p-3 text-sm">
              <ReportButton targetType="post" targetId={item.id} />
              <BlockButton userId={item.user.id} />
            </div>
          </details>
        )}
      </div>
      {(item.removedAt || item.body) && (
        <p className={`mt-0.5 text-[0.9375rem] leading-relaxed break-words whitespace-pre-line ${item.removedAt ? "text-mute italic" : ""}`}>
          {item.removedAt ? t.removed : item.body}
        </p>
      )}
      {!item.removedAt && item.photo && <PostPhoto photo={item.photo} author={item.user.name} />}
    </>
  );

  return (
    <main>
      <AppHeader label={copy.app.tabs.forum} title={viewer.staff ? t.heading : (viewer.user.field?.name ?? t.heading)} />

      <div className="mx-auto max-w-xl px-5 pt-5 pb-10">
        <div className="ed-card flex gap-3 p-4">
          <Avatar name={viewer.user.name} image={photoUrl(viewer.user)} size={40} />
          <div className="min-w-0 flex-1">
            <p className="mb-2 text-[0.875rem] font-medium">{viewer.user.name}</p>
            <PostForm variant="app" fields={viewer.staff ? fields : undefined} defaultBody={shared ? `${shared.title}\n${siteUrl()}/articles/${shared.slug}` : ""} />
          </div>
        </div>

        {posts.length === 0 ? (
          <div className="ed-card mt-5 p-8 text-center">
            <p className="font-serif text-[1.25rem]">{t.empty}</p>
          </div>
        ) : (
          <ul className="ed-card mt-5 divide-y divide-line">
            {posts.map((p) => {
              const threaded = p.replies.length > 0;
              return (
                <li key={p.id} className="p-4">
                  <div className="flex gap-3">
                    {/* The photo, with a thread line running down to the replies. */}
                    <div className="flex flex-col items-center">
                      <Link href={`/app/members/${p.user.id}`} aria-label={p.user.name ?? ""}>
                        <Avatar name={p.user.name} image={photoUrl(p.user)} size={40} />
                      </Link>
                      {threaded && <span className="mt-2 w-0.5 flex-1 rounded-full bg-line" aria-hidden="true" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Body item={p} />
                      {!p.removedAt && (
                        <details className="group mt-2">
                          <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-[0.8125rem] text-mute hover:text-ink [&::-webkit-details-marker]:hidden">
                            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z" />
                            </svg>
                            {threaded ? t.replies(p.replies.length) : t.reply}
                          </summary>
                          <PostForm parentId={p.id} variant="app" />
                        </details>
                      )}
                    </div>
                  </div>

                  {threaded && (
                    <ul className="mt-3 space-y-3">
                      {p.replies.map((r) => (
                        <li key={r.id} className="flex gap-3">
                          <div className="flex w-10 shrink-0 justify-center">
                            <Link href={`/app/members/${r.user.id}`} aria-label={r.user.name ?? ""}>
                              <Avatar name={r.user.name} image={photoUrl(r.user)} size={28} />
                            </Link>
                          </div>
                          <div className="min-w-0 flex-1">
                            <Body item={r} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
