import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/Avatar";
import { ConnectButton } from "@/components/social";
import { MembersLocked } from "@/components/MembersLocked";
import { SocialSwitch } from "@/components/SocialSwitch";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { activeMemberWhere, blockedIds, relationOf } from "@/lib/social";

export const metadata = { title: "Members" };

type Tab = "all" | "requests" | "connected";

/**
 * Find members across every field, answer requests, and see connections. Members, and admins
 * (who see everyone and message without connecting). A city shows only for connections.
 */
export default async function MembersPage({ searchParams }: PageProps<"/app/members">) {
  const viewer = await requireAppAccess();
  const t = copy.social;
  const sp = await searchParams;
  const admin = viewer.isAdmin;
  // Admins don't connect, so they only have the full list.
  const tab: Tab = !admin && (sp.tab === "requests" || sp.tab === "connected") ? sp.tab : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const field = typeof sp.field === "string" ? sp.field : "";

  if (viewer.plan !== "PRO" && !admin) {
    return (
      <main>
        <AppHeader label={copy.app.tabs.connect} title={t.members}>
          <SocialSwitch active="members" />
        </AppHeader>
        <MembersLocked signedIn={!!viewer} admin={false} callbackUrl="/app/members" />
      </main>
    );
  }

  const me = viewer.user.id;
  const hidden = admin ? [] : await blockedIds(me);
  const [fields, mine, pendingIn] = await Promise.all([
    db.field.findMany({ orderBy: { position: "asc" }, select: { id: true, name: true } }),
    admin ? [] : db.connection.findMany({ where: { OR: [{ requesterId: me }, { addresseeId: me }] } }),
    admin ? 0 : db.connection.count({ where: { addresseeId: me, status: "PENDING" } }),
  ]);
  const byOther = new Map(mine.map((c) => [c.requesterId === me ? c.addresseeId : c.requesterId, c]));

  const select = { id: true, name: true, image: true, photoUpdatedAt: true, city: true, field: { select: { name: true } } } as const;
  let people: { id: string; name: string | null; image: string | null; photoUpdatedAt: Date | null; city: string | null; field: { name: string } | null }[] = [];
  if (tab === "all") {
    people = await db.user.findMany({
      where: {
        ...activeMemberWhere(),
        id: { notIn: [me, ...hidden] },
        ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
        ...(field ? { fieldId: field } : {}),
      },
      orderBy: { name: "asc" },
      take: 80,
      select,
    });
  } else {
    const ids = mine
      .filter((c) => (tab === "requests" ? c.status === "PENDING" : c.status === "ACCEPTED"))
      .map((c) => (c.requesterId === me ? c.addresseeId : c.requesterId))
      .filter((id) => !hidden.includes(id));
    people = ids.length ? await db.user.findMany({ where: { id: { in: ids }, ...activeMemberWhere() }, orderBy: { name: "asc" }, select }) : [];
    // Requests to answer come before requests the viewer sent.
    if (tab === "requests") people.sort((a, b) => Number(byOther.get(b.id)?.addresseeId === me) - Number(byOther.get(a.id)?.addresseeId === me));
  }

  const tabLink = (key: Tab) => `/app/members${key === "all" ? "" : `?tab=${key}`}`;
  const fieldLink = (id: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (id) params.set("field", id);
    const qs = params.toString();
    return `/app/members${qs ? `?${qs}` : ""}`;
  };
  const fieldName = field ? fields.find((f) => f.id === field)?.name : undefined;
  const capped = tab === "all" && people.length >= 80;

  return (
    <main>
      <AppHeader label={copy.app.tabs.connect} title={t.members}>
        <p className="mt-2 text-[0.875rem] text-mute">{admin ? t.adminMembersIntro : t.membersIntro}</p>
        <SocialSwitch active="members" userId={me} />
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-5 pb-10">
        {/* All / Requests / Connected as a sliding pill control. */}
        {!admin && (
          <nav aria-label={t.members} className="grid grid-cols-3 gap-1 rounded-full bg-gold-pale p-1">
            {(["all", "requests", "connected"] as Tab[]).map((key) => (
              <Link
                key={key}
                href={tabLink(key)}
                aria-current={tab === key ? "page" : undefined}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-full text-sm transition-colors ${tab === key ? "bg-paper font-medium text-ink shadow-sm" : "text-mute hover:text-ink"}`}
              >
                {t.tabs[key]}
                {key === "requests" && pendingIn > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.6875rem] font-medium">{pendingIn}</span>
                )}
              </Link>
            ))}
          </nav>
        )}

        {tab === "all" && (
          <>
            <form className={`ig-input ${admin ? "" : "mt-4"} flex items-center gap-2 rounded-full pr-1.5 pl-4`} role="search">
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-mute" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5" />
              </svg>
              <label htmlFor="m-q" className="sr-only">
                {t.search}
              </label>
              <input id="m-q" name="q" type="search" defaultValue={q} placeholder={t.search} className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-mute" />
              {field && <input type="hidden" name="field" value={field} />}
              <button type="submit" className="ig-send min-h-9 rounded-full px-3 text-sm">
                {copy.articles.searchButton}
              </button>
            </form>
            <nav aria-label={t.allFields} className="swipe-rail -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
              <Link href={fieldLink("")} aria-current={field ? undefined : "page"} className="x-pill">
                {t.allFields}
              </Link>
              {fields.map((f) => (
                <Link key={f.id} href={fieldLink(f.id)} aria-current={field === f.id ? "page" : undefined} className="x-pill">
                  {f.name}
                </Link>
              ))}
            </nav>
          </>
        )}

        {people.length === 0 ? (
          <div className="ed-card mt-6 flex flex-col items-center px-6 py-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-gold-pale text-tika" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.74" />
              </svg>
            </span>
            <p className="mt-4 text-mute">{tab === "all" ? t.noMembers : tab === "requests" ? t.noRequests : t.noConnections}</p>
          </div>
        ) : (
          <>
            {/* How many, and in which field: a quiet directory heading. */}
            <p className="mt-5 flex items-center gap-2 text-[0.6875rem] font-medium tracking-[0.16em] text-mute uppercase">
              <span>{capped ? `${t.memberCount(people.length)}+` : t.memberCount(people.length)}</span>
              {fieldName && (
                <>
                  <span aria-hidden="true" className="h-px w-4 bg-line" />
                  <span className="text-tika">{fieldName}</span>
                </>
              )}
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-3">
              {people.map((p) => {
                const c = byOther.get(p.id) ?? null;
                const relation = relationOf(me, c);
                const showCity = (admin || relation === "connected") && p.city;
                const status = admin ? null : relation === "connected" ? t.connected : relation === "received" ? t.wantsToConnect : null;
                return (
                  <li key={p.id} className="mem-card relative flex flex-col overflow-hidden rounded-2xl border border-line bg-paper">
                    <div className="mem-cover h-20" aria-hidden="true" />
                    {status && (
                      <span className={`absolute top-2.5 right-2.5 rounded-full px-2 py-0.5 text-[0.625rem] font-semibold tracking-wide uppercase ${relation === "received" ? "bg-[#e2b65a] text-[#1d1b18]" : "bg-white/15 text-white"}`}>
                        {status}
                      </span>
                    )}
                    <Link href={`/app/members/${p.id}`} className="-mt-10 flex flex-col items-center px-3 text-center">
                      <span className={`flex rounded-full p-[2.5px] ${relation === "received" ? "ig-ring" : "bg-paper"}`}>
                        <span className="flex rounded-full bg-paper p-[2px]">
                          <Avatar name={p.name} image={photoUrl(p)} size={72} />
                        </span>
                      </span>
                      <span className="mt-2.5 block w-full truncate font-serif text-[1.0625rem] leading-snug">{p.name}</span>
                      <span className="mt-1 block w-full truncate text-[0.6875rem] font-medium tracking-[0.14em] text-tika uppercase">{p.field?.name ?? "\u00a0"}</span>
                      <span className="mt-1 flex h-5 w-full items-center justify-center gap-1 text-[0.8125rem] text-mute">
                        {showCity && (
                          <>
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
                              <circle cx="12" cy="9.5" r="2.5" />
                            </svg>
                            <span className="truncate">{p.city}</span>
                          </>
                        )}
                      </span>
                    </Link>
                    <div className="mt-auto px-3 pt-3 pb-3.5">
                      {admin || relation === "connected" ? (
                        <Link href={`/app/messages/${p.id}`} className="btn btn-sm btn-alt w-full !rounded-lg">
                          {t.message}
                        </Link>
                      ) : (
                        <ConnectButton userId={p.id} relation={relation} connectionId={c?.id} full />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
