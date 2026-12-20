import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { formatDate } from "@/components/ArticleCard";
import { Avatar } from "@/components/Avatar";
import { CitySelect } from "@/components/CitySelect";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { userIdByMemberNumber } from "@/lib/app";
import { photoUrl } from "@/lib/photo";
import { listFields } from "@/lib/queries";
import { CreateLoginForm } from "./logins";

/** Ids an admin's search points to directly: a member number ("001", "No. 1"), a card code or an account id. */
async function directMatches(q: string) {
  const ids = new Set<string>();
  const num = /^(?:no\.?\s*|#)?0*(\d{1,6})$/i.exec(q);
  if (num) {
    const id = await userIdByMemberNumber(Number(num[1]));
    if (id) ids.add(id);
  }
  if (/^[\w-]{12,40}$/.test(q)) {
    const byCode = await db.user.findFirst({ where: { OR: [{ memberCode: q }, { id: q }] }, select: { id: true } });
    if (byCode) ids.add(byCode.id);
  }
  return [...ids];
}

const statuses = [
  { value: "", label: "All statuses" },
  { value: "member", label: "Active members" },
  { value: "signed", label: "Signed up, not a member" },
  { value: "setup", label: "Setup not finished" },
  { value: "suspended", label: "Suspended" },
] as const;

export default async function AdminMembers({ searchParams }: PageProps<"/admin/members">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const field = typeof sp.field === "string" ? sp.field.slice(0, 40) : "";
  const city = typeof sp.city === "string" ? sp.city.slice(0, 40) : "";
  const status = typeof sp.status === "string" && statuses.some((s) => s.value === sp.status) ? sp.status : "";
  const removed = sp.removed === "1";
  const now = new Date();

  const activePro: Prisma.SubscriptionWhereInput = { package: "PRO", status: "ACTIVE", startsAt: { lte: now }, expiresAt: { gt: now } };
  const statusWhere: Prisma.UserWhereInput =
    status === "member"
      ? { subscriptions: { some: activePro } }
      : status === "signed"
        ? { onboardedAt: { not: null }, subscriptions: { none: activePro } }
        : status === "setup"
          ? { onboardedAt: null }
          : status === "suspended"
            ? { status: "SUSPENDED" }
            : {};

  const direct = q ? await directMatches(q) : [];
  const [fields, users, total, active, signed, suspended] = await Promise.all([
    listFields(),
    db.user.findMany({
      where: {
        role: "MEMBER", // admin accounts are not members
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { username: { contains: q.toLowerCase() } },
                { contact: { contains: q, mode: "insensitive" } },
                ...(direct.length ? [{ id: { in: direct } }] : []),
              ],
            }
          : {}),
        ...(field ? { fieldId: field } : {}),
        ...(city ? { city } : {}),
        ...statusWhere,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        field: { select: { name: true } },
        subscriptions: { where: activePro, orderBy: { expiresAt: "desc" } },
      },
    }),
    db.user.count({ where: { role: "MEMBER" } }),
    db.user.count({ where: { role: "MEMBER", subscriptions: { some: activePro } } }),
    db.user.count({ where: { role: "MEMBER", onboardedAt: { not: null }, subscriptions: { none: activePro } } }),
    db.user.count({ where: { role: "MEMBER", status: "SUSPENDED" } }),
  ]);
  // A member-number, card-code or id match goes to the top.
  users.sort((a, b) => Number(direct.includes(b.id)) - Number(direct.includes(a.id)));
  const filtered = Boolean(q || field || city || status);

  const tiles = [
    { label: "All accounts", value: total, href: "/admin/members", on: !status },
    { label: "Active members", value: active, href: "/admin/members?status=member", on: status === "member" },
    { label: "Signed up, not a member", value: signed, href: "/admin/members?status=signed", on: status === "signed" },
    { label: "Suspended", value: suspended, href: "/admin/members?status=suspended", on: status === "suspended" },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1>Members</h1>
          <p className="mt-1 text-mute">Everyone with an Authority account, newest first.</p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
        <Link href="/admin/members/bulk-end" className="btn btn-sm btn-alt">
          End memberships on a date
        </Link>
        <details className="adm-disclosure">
          <summary className="btn btn-sm">
            <svg aria-hidden viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M10 4v12M4 10h12" />
            </svg>
            New app login
          </summary>
          <div className="adm-disclosure-panel card">
            <h2 className="text-lg">Create an app login</h2>
            <p className="mt-1 mb-4 text-sm text-mute">
              Members open the app with a username and code from you. To give an existing member a login, open them below and use App login.
            </p>
            <CreateLoginForm />
          </div>
        </details>
        </div>
      </div>

      {removed && (
        <p role="status" className="adm-notice mt-6">
          Member removed. Their account and records have been deleted.
        </p>
      )}

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link href={t.href} className={`card adm-tile ${t.on ? "adm-tile-on" : ""}`} aria-current={t.on ? "page" : undefined}>
              <span className="pay-eyebrow">{t.label}</span>
              <span className="mt-2 block text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{t.value}</span>
            </Link>
          </li>
        ))}
      </ul>

      <form method="get" role="search" className="adm-toolbar mt-6">
        <label className="adm-search">
          <span className="sr-only">Search members</span>
          <svg aria-hidden viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13.5 13.5 3 3" />
          </svg>
          <input name="q" type="search" defaultValue={q} placeholder="Name, username, email, phone, member no. or card code" autoFocus />
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select name="status" defaultValue={status} className="input mt-0">
            {statuses.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Field</span>
          <select name="field" defaultValue={field} className="input mt-0">
            <option value="">All fields</option>
            {fields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">City</span>
          <CitySelect defaultValue={city} placeholder="All cities" className="input mt-0" />
        </label>
        <button type="submit" className="btn btn-sm">
          Search
        </button>
        {filtered && (
          <Link href="/admin/members" className="btn-ghost">
            Clear
          </Link>
        )}
      </form>

      <p className="mt-5 text-sm text-mute">
        {users.length === 0
          ? "No members match."
          : `${users.length === 100 ? "Showing the 100 most recent" : `${users.length} ${users.length === 1 ? "account" : "accounts"}`}${q ? ` for “${q}”` : ""}${users.length === 100 ? ". Use the filters to narrow down." : ""}`}
      </p>

      {users.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="table-admin adm-roster w-full">
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col">Field</th>
                <th scope="col">City</th>
                <th scope="col">Status</th>
                <th scope="col">Joined</th>
                <th scope="col">
                  <span className="sr-only">Manage</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const pro = u.subscriptions[0];
                const badge =
                  u.status === "SUSPENDED"
                    ? { cls: "pay-status-no", text: "Suspended" }
                    : pro
                      ? { cls: "pay-status-ok", text: "Member" }
                      : u.onboardedAt
                        ? { cls: "adm-badge-gold", text: "Signed up" }
                        : { cls: "adm-badge-mute", text: "Setup not finished" };
                const email = u.email.endsWith("@member.invalid") ? null : u.email;
                return (
                  <tr key={u.id} className={direct.includes(u.id) ? "adm-row-match" : undefined}>
                    <td>
                      <Link href={`/admin/members/${u.id}`} className="flex min-w-[14rem] items-center gap-3">
                        <Avatar name={u.name} image={photoUrl(u)} size={40} />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-ink">{u.name ?? "—"}</span>
                          <span className="block truncate text-xs text-mute">
                            {u.username ? <span className="font-mono">@{u.username}</span> : "No app login"}
                            {email && <> · {email}</>}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="whitespace-nowrap">{u.field?.name ?? <span className="text-mute">—</span>}</td>
                    <td className="whitespace-nowrap">{u.city ?? <span className="text-mute">—</span>}</td>
                    <td className="whitespace-nowrap">
                      <span className={`pay-status ${badge.cls}`}>{badge.text}</span>
                      {pro && u.status !== "SUSPENDED" && <p className="mt-1 text-xs text-mute">until {formatDate(pro.expiresAt)}</p>}
                    </td>
                    <td className="whitespace-nowrap text-mute">{formatDate(u.createdAt)}</td>
                    <td className="text-right">
                      <Link href={`/admin/members/${u.id}`} className="adm-manage">
                        Manage
                        <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="m8 5 5 5-5 5" />
                        </svg>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
