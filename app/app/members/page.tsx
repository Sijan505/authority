import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { ConnectButton } from "@/components/social";
import { MembersLocked } from "@/components/MembersLocked";
import { ConnectHeader, SectionHead, listClass } from "@/components/ConnectHeader";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { activeMemberWhere, adminUserWhere, blockedIds, relationOf } from "@/lib/social";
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
        <ConnectHeader title={t.members} active="members" />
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

  const select = { id: true, name: true, image: true, photoUpdatedAt: true, city: true, role: true, field: { select: { name: true } } } as const;
  let people: { id: string; name: string | null; image: string | null; photoUpdatedAt: Date | null; city: string | null; role: string; field: { name: string } | null }[] = [];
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
    // Members, and the Authority team: a request from an admin must show here, or it can't be answered.
    people = ids.length ? await db.user.findMany({ where: { id: { in: ids }, OR: [activeMemberWhere(), adminUserWhere()] }, orderBy: { name: "asc" }, select }) : [];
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

  const chip = (on: boolean) =>
    `inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] whitespace-nowrap transition-colors ${on ? "bg-ink text-ivory" : "bg-paper text-ink/85 shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-gold-pale/40"}`;
  const outline = "inline-flex h-8 items-center rounded-[9px] px-3.5 text-[0.8125rem] font-semibold whitespace-nowrap text-ink shadow-[inset_0_0_0_1px_var(--color-line)]";

  return (
    <main className="pb-10">
      <ConnectHeader title={heading} sub={countLine} active="members" userId={me} />

      <div className="mx-auto max-w-xl px-4">
        {tab === "all" && (
          <form className="mt-3 flex h-10 items-center gap-2 rounded-[11px] bg-gold-pale/70 px-3 focus-within:ring-1 focus-within:ring-ink" role="search">
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-mute" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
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
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-mute/80"
            />
            {field && <input type="hidden" name="field" value={field} />}
          </form>
        )}

        {/* All / Requests / Connected, then the fields. */}
        <nav aria-label={t.members} className="swipe-rail -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-0.5">
          {!admin &&
            (["requests", "connected"] as Tab[]).map((key) => (
              <Link key={key} href={tabLink(tab === key ? "all" : key)} aria-current={tab === key ? "page" : undefined} className={chip(tab === key)}>
                {t.tabs[key]}
                {key === "requests" && pendingIn > 0 && <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-tika px-1 text-[0.6875rem] font-bold text-white">{pendingIn}</span>}
              </Link>
            ))}
          {tab === "all" && (
            <>
              <Link href={link({ field: "" })} aria-current={field ? undefined : "page"} className={chip(!field)}>
                {t.allFields}
              </Link>
              {fields.map((f) => (
                <Link key={f.id} href={link({ field: f.id })} aria-current={field === f.id ? "page" : undefined} className={chip(field === f.id)}>
                  {f.name}
                </Link>
              ))}
            </>
          )}
        </nav>

        <section aria-labelledby="dir-title">
          <SectionHead id="dir-title" title={tab === "all" ? t.tabs.all : t.tabs[tab]} />
          {people.length === 0 ? (
            <p className="rounded-[14px] bg-paper px-4 py-8 text-center font-semibold shadow-[0_0_0_0.5px_var(--color-line)]">
              {tab === "all" ? t.noMembers : tab === "requests" ? t.noRequests : t.noConnections}
            </p>
          ) : (
            <ul className={listClass}>
              {people.map((p) => {
                const c = byOther.get(p.id) ?? null;
                const relation = relationOf(me, c);
                const city = admin || relation === "connected" ? p.city : null;
                const team = p.role === "ADMIN";
                const meta = team ? t.team : [p.field?.name, city].filter(Boolean).join(" · ");
                const who = (
                  <>
                    <Avatar name={p.name} image={photoUrl(p)} size={40} tone={team ? "dark" : "light"} />
                    <span className="min-w-0">
                      <b className="block truncate text-[0.9375rem] font-semibold group-hover:underline">{p.name}</b>
                      <span className="mt-0.5 block truncate text-[0.8125rem] text-mute">{meta}</span>
                    </span>
                  </>
                );
                return (
                  <li key={p.id} className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2.5 px-3.5 py-3">
                    {/* The team has no member profile to open. */}
                    {team ? (
                      <span className="flex min-w-0 flex-1 items-center gap-3">{who}</span>
                    ) : (
                      <Link href={`/app/members/${p.id}`} className="group flex min-w-0 flex-1 items-center gap-3">
                        {who}
                      </Link>
                    )}
                    <div className={answering(relation) ? "basis-full pl-[52px]" : "shrink-0"}>
                      {admin || relation === "connected" ? (
                        <Link href={`/app/messages/${p.id}`} className={outline}>
                          {t.message}
                        </Link>
                      ) : relation === "sent" ? (
                        <span className={`${outline} text-mute`}>{t.requested}</span>
                      ) : relation === "received" && tab !== "requests" ? (
                        <Link href={tabLink("requests")} className={`${outline} text-tika`}>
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
            <Link href={link({ n: shown + PAGE })} scroll={false} className="mt-3 block py-2 text-center text-[0.8125rem] font-semibold text-tika hover:underline">
              {t.loadMore}
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}
