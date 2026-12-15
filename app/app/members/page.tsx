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
import type { Prisma } from "@/generated/prisma/client";

export const metadata = { title: "Members" };

type Tab = "all" | "requests" | "connected";

const PAGE = 20;
const MAX = 200;

/**
 * Find members across every field, answer requests, and see connections, as one directory list.
 * Members, and admins (who see everyone and message without connecting). A city shows only for
 * connections, so members search by name or field; admins also search by city.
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
  const shown = Math.min(MAX, Math.max(PAGE, Math.round(Number(sp.n) / PAGE) * PAGE || PAGE));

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
  let total = 0;
  if (tab === "all") {
    const contains = { contains: q, mode: "insensitive" as const };
    const where: Prisma.UserWhereInput = {
      ...activeMemberWhere(),
      id: { notIn: [me, ...hidden] },
      ...(q ? { OR: [{ name: contains }, { field: { name: contains } }, ...(admin ? [{ city: contains }] : [])] } : {}),
      ...(field ? { fieldId: field } : {}),
    };
    [people, total] = await Promise.all([db.user.findMany({ where, orderBy: { name: "asc" }, take: shown, select }), db.user.count({ where })]);
  } else {
    const ids = mine
      .filter((c) => (tab === "requests" ? c.status === "PENDING" : c.status === "ACCEPTED"))
      .map((c) => (c.requesterId === me ? c.addresseeId : c.requesterId))
      .filter((id) => !hidden.includes(id));
    people = ids.length ? await db.user.findMany({ where: { id: { in: ids }, ...activeMemberWhere() }, orderBy: { name: "asc" }, select }) : [];
    total = people.length;
    // Requests to answer come before requests the viewer sent.
    if (tab === "requests") people.sort((a, b) => Number(byOther.get(b.id)?.addresseeId === me) - Number(byOther.get(a.id)?.addresseeId === me));
  }

  const tabLink = (key: Tab) => `/app/members${key === "all" ? "" : `?tab=${key}`}`;
  const link = (over: { field?: string; n?: number }) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    const f = over.field ?? field;
    if (f) params.set("field", f);
    if (over.n) params.set("n", String(over.n));
    const qs = params.toString();
    return `/app/members${qs ? `?${qs}` : ""}`;
  };
  // On the Requests tab, Accept and Decline get their own line under the name.
  const answering = (relation: string) => !admin && tab === "requests" && relation === "received";
  const more = tab === "all" && total > people.length && shown < MAX;
  const heading = tab === "all" ? t.members : t.tabs[tab];
  const countLine = tab === "all" ? (q || field ? t.membersFound(total) : t.membersAcross(total)) : t.memberCount(total);

  return (
    <main>
      <AppHeader label={copy.app.tabs.connect}>
        <SocialSwitch active="members" userId={me} />
      </AppHeader>

      <div className="mx-auto max-w-xl px-4 pt-5 pb-10">
        {/* All / Requests / Connected. */}
        {!admin && (
          <nav aria-label={t.members} className="mb-4 grid grid-cols-3 gap-1 rounded-full bg-gold-pale p-1">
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

        {/* The directory: heading, search and fields, then one row per member. */}
        <section aria-labelledby="dir-title" className="dir-card overflow-hidden rounded-2xl border border-line bg-paper">
          <div className="px-4 pt-4 pb-4">
            <h1 id="dir-title" className="font-serif text-[1.75rem] leading-tight">
              {heading}
            </h1>
            <p className="mt-0.5 text-[0.8125rem] text-mute">{countLine}</p>

            {tab === "all" && (
              <>
                <form className="mt-4 flex items-center gap-2.5 rounded-xl border border-line bg-paper px-3.5 focus-within:border-ink" role="search">
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-ink" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5" />
                  </svg>
                  <label htmlFor="m-q" className="sr-only">
                    {admin ? t.searchAdmin : t.search}
                  </label>
                  <input
                    id="m-q"
                    name="q"
                    type="search"
                    defaultValue={q}
                    placeholder={admin ? t.searchAdmin : t.search}
                    className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-mute"
                  />
                  {field && <input type="hidden" name="field" value={field} />}
                </form>
                <nav aria-label={t.allFields} className="swipe-rail -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-0.5">
                  <Link href={link({ field: "" })} aria-current={field ? undefined : "page"} className="dir-chip">
                    {t.allFields}
                  </Link>
                  {fields.map((f) => (
                    <Link key={f.id} href={link({ field: f.id })} aria-current={field === f.id ? "page" : undefined} className="dir-chip">
                      {f.name}
                    </Link>
                  ))}
                </nav>
              </>
            )}
          </div>

          {people.length === 0 ? (
            <p className="border-t border-gold px-4 py-10 text-center text-mute">{tab === "all" ? t.noMembers : tab === "requests" ? t.noRequests : t.noConnections}</p>
          ) : (
            <ul className="divide-y divide-line border-t border-gold">
              {people.map((p) => {
                const c = byOther.get(p.id) ?? null;
                const relation = relationOf(me, c);
                const city = admin || relation === "connected" ? p.city : null;
                const meta = [city, p.field?.name].filter(Boolean).join(" · ");
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3.5">
                    <Link href={`/app/members/${p.id}`} className="group flex min-w-0 flex-1 items-center gap-3.5">
                      <Avatar name={p.name} image={photoUrl(p)} size={48} tone="dark" />
                      <span className="min-w-0">
                        <span className="block truncate font-serif text-[1.125rem] leading-snug group-hover:underline">{p.name}</span>
                        <span className="block truncate text-[0.8125rem] text-mute">{meta}</span>
                      </span>
                    </Link>
                    <div className={answering(relation) ? "basis-full pl-[62px]" : "shrink-0"}>
                      {admin ? (
                        <Link href={`/app/messages/${p.id}`} className="dir-badge dir-badge-gold hover:underline">
                          {t.message}
                        </Link>
                      ) : relation === "connected" ? (
                        <Link href={`/app/messages/${p.id}`} className="dir-badge dir-badge-gold hover:underline">
                          {t.connected}
                        </Link>
                      ) : relation === "sent" ? (
                        <span className="dir-badge dir-badge-blue">{t.requested}</span>
                      ) : relation === "received" && tab !== "requests" ? (
                        <Link href={tabLink("requests")} className="dir-badge dir-badge-blue hover:underline">
                          {t.wantsToConnect}
                        </Link>
                      ) : (
                        <ConnectButton userId={p.id} relation={relation} connectionId={c?.id} full={answering(relation)} />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {more && (
            <Link href={link({ n: shown + PAGE })} scroll={false} className="block border-t border-line py-3.5 text-center text-[0.875rem] text-tika hover:underline">
              {t.loadMore}
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}
