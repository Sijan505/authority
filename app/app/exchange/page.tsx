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

  const [fields, { field }] = await Promise.all([listFields(), searchParams]);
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

  return (
    <main>
      <AppHeader label={t.name} title={viewer.staff ? t.name : (viewer.user.field?.name ?? t.name)}>
        <p className="mt-2 text-[0.875rem] text-mute">{t.intro}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/app/exchange/new" className="btn btn-sm !rounded-full">
            + {t.openToCollab}
          </Link>
          <Link href="/app/exchange/mine" className="btn-ghost btn-sm !rounded-full">
            {t.mine}
            {waiting > 0 && <span className="ml-1.5 rounded-full bg-tika px-1.5 text-[0.75rem] text-ivory">{waiting}</span>}
          </Link>
        </div>
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-5 pb-10">
        {viewer.staff && (
          <nav aria-label="Filter by field" className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1">
            <Link href="/app/exchange" aria-current={!pick ? "page" : undefined} className="chip-face shrink-0 aria-[current=page]:bg-ink aria-[current=page]:text-ivory">
              {t.allFields}
            </Link>
            {fields.map((f) => (
              <Link
                key={f.id}
                href={`/app/exchange?field=${f.slug}`}
                aria-current={pick?.id === f.id ? "page" : undefined}
                className="chip-face shrink-0 aria-[current=page]:bg-ink aria-[current=page]:text-ivory"
              >
                {f.name}
              </Link>
            ))}
          </nav>
        )}

        {posts.length === 0 ? (
          <div className="ed-card p-8 text-center">
            <p className="font-serif text-[1.25rem]">{pick ? t.emptyField : t.empty}</p>
          </div>
        ) : (
          <ul className="space-y-4">
            {posts.map((p) => {
              const mine = p.user.id === me;
              return (
                <li key={p.id} className="ed-card overflow-hidden">
                  {p.photo && (
                    // A members-only photo from our own route; next/image can't forward the session.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/exchange-photo/${p.photo.id}?size=small`}
                      alt=""
                      width={p.photo.width}
                      height={p.photo.height}
                      loading="lazy"
                      className="max-h-72 w-full object-cover"
                    />
                  )}
                  <div className="p-4">
                    <p className="text-[0.75rem] font-medium tracking-[0.14em] text-tika uppercase">{p.field.name}</p>
                    <h2 className="mt-1 font-serif text-[1.25rem] leading-snug">{p.title}</h2>
                    <p className="mt-2 text-[0.9375rem] leading-relaxed break-words whitespace-pre-line">{p.description}</p>

                    <div className="mt-4 flex items-center gap-2.5">
                      <Link href={`/app/members/${p.user.id}`} aria-label={p.user.name ?? ""}>
                        <Avatar name={p.user.name} image={photoUrl(p.user)} size={32} />
                      </Link>
                      <p className="min-w-0 flex-1 truncate text-[0.875rem]">
                        <Link href={`/app/members/${p.user.id}`} className="font-medium hover:underline">
                          {p.user.name}
                        </Link>{" "}
                        <span className="text-mute">
                          · {t.tier[tierOf(p.user)]} · <time dateTime={(p.approvedAt ?? p.createdAt).toISOString()}>{chatAgo(p.approvedAt ?? p.createdAt)}</time>
                        </span>
                      </p>
                    </div>

                    {!mine && (
                      <div className="mt-4 flex items-start justify-between gap-3">
                        <InterestButton postId={p.id} sent={p.interests.length > 0} />
                        <details className="relative shrink-0">
                          <summary
                            aria-label={copy.discussion.more}
                            className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-full text-mute hover:bg-gold-pale [&::-webkit-details-marker]:hidden"
                          >
                            ⋯
                          </summary>
                          <div className="ed-card absolute right-0 bottom-10 z-10 w-56 space-y-2 p-3 text-sm">
                            <ExchangeReportButton targetType="post" targetId={p.id} />
                            <BlockButton userId={p.user.id} />
                          </div>
                        </details>
                      </div>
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
