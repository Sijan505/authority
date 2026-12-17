import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { BlockButton } from "@/components/community";
import { ExchangeLocked } from "@/components/ExchangeLocked";
import { ExchangeReportButton, InterestButton } from "@/components/Exchange";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { inExchange, tierOf, visiblePostsWhere } from "@/lib/exchange";
import { photoUrl } from "@/lib/photo";
import { listFields } from "@/lib/queries";
import { seesBrandCollabs } from "@/lib/brand-collab-access";
import { collabText } from "@/content/brand-collabs";

export const metadata = { title: copy.exchange.name };

/**
 * The Exchange: approved, unexpired "Open to collab" posts in the member's field, newest first.
 * Admins see every field, with a field filter. Members see only posts made after they joined,
 * and nothing from anyone blocked either way.
 */
export default async function ExchangePage({ searchParams }: PageProps<"/app/exchange">) {
  const viewer = await requireAppAccess();
  if (!inExchange(viewer)) return <ExchangeLocked />;
  const t = copy.exchange;
  const me = viewer.user.id;

  const [fields, { field }, collabs] = await Promise.all([listFields(), searchParams, seesBrandCollabs(viewer)]);
  const pick = viewer.staff ? fields.find((f) => f.slug === field) : undefined;
  const where = await visiblePostsWhere(viewer, pick?.id);

  const [posts, waiting] = await Promise.all([
    db.exchangePost.findMany({
      where,
      orderBy: { approvedAt: "desc" },
      take: 60,
      include: {
        user: { select: { id: true, name: true, image: true, photoUpdatedAt: true, role: true } },
        field: { select: { name: true } },
        photo: { select: { id: true, width: true, height: true } },
        interests: { where: { senderId: me }, select: { id: true } },
      },
    }),
    db.exchangeInterest.count({ where: { status: "PENDING", post: { userId: me } } }),
  ]);

  // The people posting, newest first, as a row of story-style rings that jump to their post.
  const posters = [...new Map(posts.map((p) => [p.user.id, { user: p.user, postId: p.id }])).values()].slice(0, 12);

  return (
    <main>
      <AppHeader
        title={t.name}
        right={
          <Link href="/app/exchange/new" className="ig-mine inline-flex min-h-9 items-center gap-1 rounded-full px-4 text-[0.875rem] font-medium shadow-sm">
            <span aria-hidden="true" className="text-[1.125rem] leading-none">+</span> {t.openToCollab}
          </Link>
        }
      />

      <div className="mx-auto max-w-xl pb-10">
        {/* Stories row: who's looking for collaborators right now. */}
        {posters.length > 0 && (
          <nav aria-label="Members posting" className="flex gap-4 overflow-x-auto px-5 pt-5 pb-2">
            {posters.map(({ user, postId }) => (
              <a key={user.id} href={`#post-${postId}`} className="flex w-16 shrink-0 flex-col items-center gap-1.5">
                <span className="ig-ring block rounded-full p-[2.5px]">
                  <span className="flex rounded-full border-2 border-ivory">
                    <Avatar name={user.name} image={photoUrl(user)} size={54} />
                  </span>
                </span>
                <span className="w-full truncate text-center text-[0.6875rem]">{(user.name ?? "").split(" ")[0]}</span>
              </a>
            ))}
          </nav>
        )}

        {/* Field pills: admins filter every field; members see their own, plus their posts and requests. */}
        <nav aria-label="Filter" className="flex gap-2 overflow-x-auto px-5 pt-3 pb-1">
          {viewer.staff ? (
            <>
              <Link href="/app/exchange" aria-current={!pick ? "page" : undefined} className="x-pill">
                {t.allFields}
              </Link>
              {fields.map((f) => (
                <Link key={f.id} href={`/app/exchange?field=${f.slug}`} aria-current={pick?.id === f.id ? "page" : undefined} className="x-pill">
                  {f.name}
                </Link>
              ))}
            </>
          ) : (
            <span aria-current="page" className="x-pill">
              #{viewer.user.field?.name}
            </span>
          )}
          {collabs && (
            <Link href="/app/brand-collabs" className="x-pill">
              {collabText.name}
            </Link>
          )}
          <Link href="/app/exchange/mine" className="x-pill">
            {t.mine}
            {waiting > 0 && <span className="ml-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#d62976] px-1 text-[0.6875rem] font-semibold text-white">{waiting}</span>}
          </Link>
        </nav>

        {posts.length === 0 ? (
          <div className="mx-5 mt-5 rounded-3xl border border-line bg-paper px-6 py-10 text-center">
            <span className="ig-ring mx-auto grid h-16 w-16 place-items-center rounded-full p-[2.5px]">
              <span className="grid h-full w-full place-items-center rounded-full bg-paper">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 7.5h11l-3-3M17 16.5H6l3 3" />
                </svg>
              </span>
            </span>
            <p className="mt-4 font-serif text-[1.25rem]">{pick ? t.emptyField : t.empty}</p>
            <Link href="/app/exchange/new" className="ig-mine mt-5 inline-flex min-h-10 items-center rounded-full px-5 text-[0.9375rem] font-medium">
              {t.openToCollab}
            </Link>
          </div>
        ) : (
          <ul className="mt-3 space-y-3 sm:px-5">
            {posts.map((p) => {
              const mine = p.user.id === me;
              const tier = tierOf(p.user);
              const at = p.approvedAt ?? p.createdAt;
              return (
                <li key={p.id} id={`post-${p.id}`} className="scroll-mt-24 border-y border-line bg-paper sm:rounded-3xl sm:border">
                  {/* Who: ring avatar, name, standing, field and time; ⋯ for report and block. */}
                  <div className="flex items-center gap-3 px-4 pt-3.5 pb-3">
                    <Link href={`/app/members/${p.user.id}`} aria-label={p.user.name ?? ""} className="ig-ring shrink-0 rounded-full p-[2px]">
                      <span className="flex rounded-full border-2 border-paper">
                        <Avatar name={p.user.name} image={photoUrl(p.user)} size={36} />
                      </span>
                    </Link>
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="flex items-center gap-1.5 text-[0.9375rem]">
                        <Link href={`/app/members/${p.user.id}`} className="truncate font-semibold hover:underline">
                          {p.user.name}
                        </Link>
                        <span className={`shrink-0 rounded-full px-2 py-px text-[0.625rem] font-semibold tracking-wide uppercase ${tier === "team" ? "bg-ink text-ivory" : "bg-[#e2b65a] text-[#1d1b18]"}`}>
                          {t.tier[tier]}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[0.8125rem] text-mute">
                        {p.field.name} · <time dateTime={at.toISOString()}>{chatAgo(at)}</time>
                      </p>
                    </div>
                    {!mine && (
                      <details className="relative shrink-0">
                        <summary
                          aria-label={copy.discussion.more}
                          className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-full text-[1.25rem] text-mute hover:bg-gold-pale [&::-webkit-details-marker]:hidden"
                        >
                          ⋯
                        </summary>
                        <div className="ed-card absolute top-10 right-0 z-10 w-56 space-y-2 p-3 text-sm">
                          <ExchangeReportButton targetType="post" targetId={p.id} />
                          <BlockButton userId={p.user.id} />
                        </div>
                      </details>
                    )}
                  </div>

                  {p.photo && (
                    // A members-only photo from our own route; next/image can't forward the session.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/exchange-photo/${p.photo.id}?size=small`}
                      alt=""
                      width={p.photo.width}
                      height={p.photo.height}
                      loading="lazy"
                      className="aspect-[4/5] max-h-[32rem] w-full bg-line object-cover"
                    />
                  )}

                  <div className="px-4 pt-3 pb-4">
                    {/* Actions first, as on a social feed. */}
                    {!mine && <InterestButton postId={p.id} sent={p.interests.length > 0} />}
                    <h2 className={`text-[1.0625rem] leading-snug font-semibold ${mine ? "" : "mt-3"}`}>{p.title}</h2>
                    <p className="mt-1 text-[0.9375rem] leading-relaxed break-words whitespace-pre-line">{p.description}</p>
                    <p className="mt-2 text-[0.875rem] font-medium text-[#4f5bd5]">#{p.field.name.replace(/\s+/g, "")}</p>
                    {mine && (
                      <Link href="/app/exchange/mine" className="mt-3 inline-block text-[0.875rem] font-medium text-tika hover:underline">
                        Your post · see requests →
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
