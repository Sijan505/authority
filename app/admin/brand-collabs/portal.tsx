import Link from "next/link";
import { notFound } from "next/navigation";
import { setBrandCollabStatus } from "@/app/actions/brand-collabs";
import { Avatar } from "@/components/Avatar";
import { browseCities } from "@/config/places";
import { collabText } from "@/content/brand-collabs";
import { COLLAB_CATEGORIES, COLLAB_SECTIONS, collabStage, parseFacts, sectionOf, deadlineToInput, formatDeadline, isCollabCategory, type CollabStatus } from "@/lib/brand-collabs";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { activeMemberWhere } from "@/lib/social";
import { CollabForm, DeleteCollabButton, type CollabValues } from "./form";

const t = collabText.admin;
const DAY = 86_400_000;
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kathmandu" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });

const STAGE: Record<CollabStatus, { label: string; pill: string }> = {
  open: { label: "Live", pill: "bg-[#e5efe2] text-[#3d6b3a]" },
  draft: { label: "Draft", pill: "bg-[#eee9dd] text-mute" },
  closed: { label: "Closed", pill: "bg-[#f4e0df] text-[#9b2226]" },
};
const SHOWS = [
  { value: "", label: "All" },
  { value: "open", label: "Live" },
  { value: "draft", label: "Draft" },
  { value: "closed", label: "Closed" },
] as const;
const TABS = [
  { value: "overview", label: "Overview" },
  { value: "interested", label: "Interested" },
  { value: "edit", label: "Edit" },
  { value: "report", label: "Report" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const card = "overflow-hidden rounded-[14px] bg-paper shadow-[inset_0_0_0_1px_var(--color-line)]";
const kicker = "text-[0.65625rem] font-bold tracking-[0.14em] text-mute uppercase";
const sub = "mb-2.5 text-[0.65625rem] font-bold tracking-[0.14em] text-tika uppercase";
const btn = "inline-flex h-[30px] items-center gap-1.5 rounded-[9px] bg-paper px-3 text-[0.75rem] font-semibold whitespace-nowrap shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-gold-pale/40";
const btnDark = "inline-flex h-[30px] items-center gap-1.5 rounded-[9px] bg-ink px-3 text-[0.75rem] font-semibold whitespace-nowrap text-ivory";
const categoryShort = (c: string) => (isCollabCategory(c) ? COLLAB_CATEGORIES[c].short : c);
const categoryLong = (c: string) => (isCollabCategory(c) ? COLLAB_CATEGORIES[c].label : c);

function Kpi({ label, value, note, warn }: { label: string; value: React.ReactNode; note?: React.ReactNode; warn?: boolean }) {
  return (
    <div className="rounded-[14px] bg-paper px-[18px] py-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
      <small className={kicker}>{label}</small>
      <b className="mt-1.5 block font-serif text-[1.75rem] leading-none font-normal tracking-tight tabular-nums">{value}</b>
      {note && <span className={`mt-1.5 block text-[0.75rem] ${warn ? "text-[#9b2226]" : "text-[#3d6b3a]"}`}>{note}</span>}
    </div>
  );
}

function StatRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-3 text-[0.84375rem] last:border-0">
      <span className="text-mute">{label}</span>
      <b className="text-right font-semibold">{children}</b>
    </div>
  );
}

function StatusButton({ id, status, label, dark }: { id: string; status: CollabStatus; label: string; dark?: boolean }) {
  return (
    <form action={setBrandCollabStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className={dark ? btnDark : btn}>
        {label}
      </button>
    </form>
  );
}

/**
 * Admin → Brand collabs: numbers across the top, the collabs on the left (search and status),
 * and the chosen collab on the right with its stage and tabs. `selected` is a collab id, "new", or null (the first).
 */
export async function CollabPortal({ selected, query }: { selected: string | null; query: { q?: string; show?: string; tab?: string } }) {
  const now = new Date();
  const q = (query.q ?? "").trim().slice(0, 60);
  const show = SHOWS.some((s) => s.value === query.show) ? (query.show as CollabStatus | "") : "";
  const tab: Tab = TABS.some((x) => x.value === query.tab) ? (query.tab as Tab) : "overview";

  const [all, interestedTotal, interestedWeek, weekByCollab, activeMembers] = await Promise.all([
    db.brandCollab.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { interests: true } } } }),
    db.brandCollabInterest.count(),
    db.brandCollabInterest.count({ where: { createdAt: { gte: new Date(now.getTime() - 7 * DAY) } } }),
    db.brandCollabInterest.groupBy({ by: ["collabId"], where: { createdAt: { gte: new Date(now.getTime() - 7 * DAY) } }, _count: { _all: true } }),
    db.user.findMany({ where: activeMemberWhere(), orderBy: { name: "asc" }, select: { id: true, name: true, username: true, city: true, field: { select: { name: true } } } }),
  ]);
  const members = activeMembers.map((m) => ({ id: m.id, name: m.name?.trim() || m.username || "—", note: [m.field?.name, m.city].filter(Boolean).join(" · ") }));
  const rows = all.map((c) => ({ ...c, stage: collabStage(c, now) }));
  const live = rows.filter((c) => c.stage === "open");
  const closingSoon = live.filter((c) => c.deadline && c.deadline.getTime() - now.getTime() < 14 * DAY);
  const needle = q.toLowerCase();
  const list = rows.filter(
    (c) => (!show || c.stage === show) && (!needle || [c.brand, c.title, c.city, categoryLong(c.category), COLLAB_SECTIONS[sectionOf(c.section)].name].some((v) => v.toLowerCase().includes(needle))),
  );

  const chosenId = selected ?? list[0]?.id ?? null;
  const isNew = chosenId === "new";
  const collab =
    chosenId && !isNew
      ? await db.brandCollab.findUnique({
          where: { id: chosenId },
          include: {
            createdBy: { select: { name: true } },
            viewers: { select: { userId: true } },
            interests: {
              orderBy: { createdAt: "desc" },
              include: { user: { select: { id: true, name: true, image: true, photoUpdatedAt: true, city: true, field: { select: { name: true } } } } },
            },
          },
        })
      : null;
  if (selected && selected !== "new" && !collab) notFound();

  // Links keep the search and status filter while moving between collabs and tabs.
  const keep = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (show) p.set("show", show);
    for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : "";
  };
  const hrefFor = (id: string, tabName?: Tab) => `/admin/brand-collabs/${id}${keep({ tab: tabName && tabName !== "overview" ? tabName : undefined })}`;
  const listHref = (s: string) => `/admin/brand-collabs${(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s) p.set("show", s);
    const str = p.toString();
    return str ? `?${str}` : "";
  })()}`;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.75rem] tracking-[0.04em] text-mute">Content / {t.heading}</p>
          <h1 className="mt-1 !font-serif text-[1.875rem] !font-normal tracking-tight">{t.heading}</h1>
        </div>
        <div className="flex items-center gap-2">
          {/* A file download, not a page: a plain link. */}
          <a href="/admin/brand-collabs/export" download className={`${btn} h-[38px] rounded-[10px] px-4 text-[0.8125rem]`}>
            Export report
          </a>
          <Link href="/admin/brand-collabs/new" className={`${btnDark} h-[38px] rounded-[10px] px-4 text-[0.8125rem]`}>
            + {t.new}
          </Link>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi label="Live collabs" value={live.length} note={`${rows.filter((c) => c.stage === "open" && now.getTime() - c.createdAt.getTime() < 30 * DAY).length} new this month`} />
        <Kpi label="Interested" value={interestedTotal} note={`+${interestedWeek} this week`} />
        <Kpi label="Drafts" value={rows.filter((c) => c.stage === "draft").length} note={`${rows.filter((c) => c.stage === "closed").length} closed`} />
        <Kpi
          label="Closing in 14 days"
          value={closingSoon.length}
          note={closingSoon.length ? <Link href="/admin/notifications" className="underline-offset-2 hover:underline">Send reminder</Link> : undefined}
          warn
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* The collabs. */}
        <section className={card} aria-label="Collabs">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <h2 className={kicker}>Collabs</h2>
            <span className="text-[0.75rem] text-mute">{rows.length} total</span>
          </div>
          <form action={selected ? `/admin/brand-collabs/${selected}` : "/admin/brand-collabs"} className="px-3.5 pt-3">
            {show && <input type="hidden" name="show" value={show} />}
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search brands, cities, options"
              aria-label="Search collabs"
              className="h-9 w-full rounded-[10px] bg-ivory px-3 text-[0.8125rem] shadow-[inset_0_0_0_1px_var(--color-line)] placeholder:text-mute/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-tika"
            />
          </form>
          <nav aria-label="Status" className="flex flex-wrap gap-1.5 px-3.5 pt-2 pb-3">
            {SHOWS.map((s) => (
              <Link
                key={s.value}
                href={listHref(s.value)}
                aria-current={show === s.value ? "page" : undefined}
                className={`rounded-full px-2.5 py-1 text-[0.71875rem] font-semibold ${show === s.value ? "bg-ink text-ivory" : "bg-ivory text-ink/85 shadow-[inset_0_0_0_1px_var(--color-line)]"}`}
              >
                {s.label}
              </Link>
            ))}
          </nav>
          {list.length === 0 ? (
            <p className="border-t border-line px-4 py-8 text-center text-[0.8125rem] text-mute">{rows.length ? "No collabs match." : t.empty}</p>
          ) : (
            <ul>
              {list.map((c) => {
                const on = c.id === chosenId;
                return (
                  <li key={c.id}>
                    <Link
                      href={hrefFor(c.id)}
                      aria-current={on ? "page" : undefined}
                      className={`flex items-center gap-3 border-t border-line px-3.5 py-3 transition-colors ${on ? "bg-gold-pale/30 shadow-[inset_3px_0_0_var(--color-tika)]" : "hover:bg-gold-pale/15"}`}
                    >
                      {c.photoPath ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`/api/brand-collab-photo/${c.id}?v=${c.updatedAt.getTime()}`} alt="" className="h-[38px] w-[38px] shrink-0 rounded-[11px] object-cover" />
                      ) : (
                        <span className={`grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] font-serif text-[1rem] ${COLLAB_SECTIONS[sectionOf(c.section)].solid}`}>{c.brand.charAt(0).toUpperCase()}</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[0.84375rem] font-semibold">{c.brand}</b>
                        <span className="mt-0.5 block truncate text-[0.75rem] text-mute">{[COLLAB_SECTIONS[sectionOf(c.section)].name, categoryShort(c.category), c.city, c.audience === "all" ? null : "Listed only"].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.65625rem] font-bold tracking-[0.02em] ${STAGE[c.stage].pill}`}>{STAGE[c.stage].label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* The chosen collab. */}
        {isNew ? (
          <section className={card} aria-label={t.new}>
            <div className="border-b border-line px-[22px] py-5">
              <h3 className="!font-serif text-[1.5rem] !font-normal">{t.new}</h3>
            </div>
            <div className="off-form px-[22px] py-5">
              <CollabForm values={{ brand: "", title: "", details: "", category: "styling", section: "gaas", subtitle: "", offer: "", offerNote: "", facts: "", audience: "listed", viewers: [], city: "", deadline: "", status: "open", photo: null }}
                cities={browseCities}
                members={members}
              />
            </div>
          </section>
        ) : !collab ? (
          <section className={`${card} px-6 py-16 text-center text-mute`}>
            <p>{t.empty}</p>
            <Link href="/admin/brand-collabs/new" className={`${btnDark} mt-4`}>
              + {t.new}
            </Link>
          </section>
        ) : (
          (() => {
            const stage = collabStage(collab, now);
            const order: CollabStatus[] = ["draft", "open", "closed"];
            const at = order.indexOf(stage);
            const week = weekByCollab.find((w) => w.collabId === collab.id)?._count._all ?? 0;
            const daysLeft = collab.deadline ? Math.ceil((collab.deadline.getTime() - now.getTime()) / DAY) : null;
            const photo = collab.photoPath ? `/api/brand-collab-photo/${collab.id}?v=${collab.updatedAt.getTime()}` : null;
            const values: CollabValues = {
              id: collab.id,
              brand: collab.brand,
              title: collab.title,
              details: collab.details,
              category: isCollabCategory(collab.category) ? collab.category : "styling",
              section: sectionOf(collab.section),
              subtitle: collab.subtitle,
              offer: collab.offer,
              offerNote: collab.offerNote,
              facts: collab.facts,
              audience: collab.audience === "all" ? "all" : "listed",
              viewers: collab.viewers.map((v) => v.userId),
              city: collab.city,
              deadline: deadlineToInput(collab.deadline),
              status: collab.status === "draft" ? "draft" : collab.status === "closed" ? "closed" : "open",
              photo,
            };
            const shownTo = collab.audience === "all" ? "All members" : `Listed (${collab.viewers.length})`;
            const byField = new Map<string, number>();
            for (const i of collab.interests) {
              const f = i.user.field?.name ?? "—";
              byField.set(f, (byField.get(f) ?? 0) + 1);
            }
            return (
              <section className={card} aria-label={collab.brand}>
                <div className="px-[22px] pt-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="!font-serif text-[1.5rem] leading-tight !font-normal">{collab.brand}</h3>
                      <p className="mt-1 text-[0.8125rem] text-mute">
                        {[STAGE[stage].label, shownTo, collab.title, collab.city, collab.deadline ? `Apply by ${formatDeadline(collab.deadline)}` : null].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {stage === "draft" && <StatusButton id={collab.id} status="open" label="Publish" dark />}
                      {stage === "open" && <StatusButton id={collab.id} status="closed" label={t.close} />}
                      {stage === "closed" && collab.status === "closed" && <StatusButton id={collab.id} status="open" label={t.reopen} />}
                      <Link href={hrefFor(collab.id, "edit")} className={btn}>
                        Edit
                      </Link>
                      {stage !== "draft" && (
                        <Link href={`/app/brand-collabs/${collab.id}`} className={btnDark}>
                          Open in app ↗
                        </Link>
                      )}
                    </div>
                  </div>
                  <ol className="mt-[18px] flex gap-1.5" aria-label="Stage">
                    {order.map((s, i) => (
                      <li
                        key={s}
                        aria-current={i === at ? "step" : undefined}
                        className={`flex-1 rounded-lg px-1 py-2 text-center text-[0.6875rem] font-bold tracking-[0.04em] ${
                          i === at ? "bg-ink text-ivory" : i < at ? "bg-[#eef4ea] text-[#3d6b3a]" : "bg-ivory text-mute/70 shadow-[inset_0_0_0_1px_var(--color-line)]"
                        }`}
                      >
                        {STAGE[s].label}
                      </li>
                    ))}
                  </ol>
                </div>

                <nav aria-label="Collab" className="mt-3.5 flex gap-0.5 overflow-x-auto border-b border-line px-3.5">
                  {TABS.map((x) => (
                    <Link
                      key={x.value}
                      href={hrefFor(collab.id, x.value)}
                      aria-current={tab === x.value ? "page" : undefined}
                      className={`-mb-px border-b-2 px-3 py-3 text-[0.8125rem] font-semibold whitespace-nowrap ${tab === x.value ? "border-tika text-ink" : "border-transparent text-mute hover:text-ink"}`}
                    >
                      {x.label}
                      {x.value === "interested" && <span className="ml-1.5 text-mute tabular-nums">{collab.interests.length}</span>}
                    </Link>
                  ))}
                </nav>

                <div className="px-[22px] py-5">
                  {tab === "overview" && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        <Kpi label="Interested" value={collab.interests.length} />
                        <Kpi label="This week" value={week} />
                        <Kpi label="Days left" value={stage === "open" && daysLeft !== null ? daysLeft : "—"} />
                      </div>
                      {stage === "open" && daysLeft !== null && daysLeft <= 14 && (
                        <div className="flex items-start gap-3 rounded-xl bg-[#fff4dc] px-4 py-3.5 text-[0.8125rem] text-ink/90">
                          <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-tika text-[0.75rem] font-bold text-white">!</span>
                          <span>
                            <b className="text-ink">Closes {formatDeadline(collab.deadline!)}.</b> {collabText.interested(collab.interests.length)}.
                          </span>
                        </div>
                      )}
                      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                        <div>
                          <p className={sub}>Collab</p>
                          {photo && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={photo} alt="" className="mb-3 aspect-[16/9] w-full rounded-xl object-cover" />
                          )}
                          <p className="text-[0.875rem] font-semibold">{collab.title}</p>
                          <p className="mt-1.5 text-[0.84375rem] leading-relaxed whitespace-pre-line text-ink/85">{collab.details}</p>
                        </div>
                        <div>
                          <p className={sub}>Details</p>
                          <StatRow label="Section">
                            <span className={COLLAB_SECTIONS[sectionOf(collab.section)].text}>
                              {COLLAB_SECTIONS[sectionOf(collab.section)].name} · {COLLAB_SECTIONS[sectionOf(collab.section)].sub}
                            </span>
                          </StatRow>
                          <StatRow label="Shown to">
                            {shownTo}
                            {collab.audience !== "all" && (
                              <Link href={hrefFor(collab.id, "edit")} className="ml-2 text-[0.75rem] font-normal text-tika underline-offset-2 hover:underline">
                                Change
                              </Link>
                            )}
                          </StatRow>
                          <StatRow label="Type">{categoryLong(collab.category)}</StatRow>
                          {collab.offer && (
                            <StatRow label="Offer">
                              {collab.offer}
                              {collab.offerNote ? ` · ${collab.offerNote}` : ""}
                            </StatRow>
                          )}
                          {parseFacts(collab.facts).map((f) => (
                            <StatRow key={f.label} label={f.label}>
                              {f.value}
                            </StatRow>
                          ))}
                          <StatRow label="City">{collab.city || "—"}</StatRow>
                          <StatRow label="Apply by">{collab.deadline ? formatDeadline(collab.deadline) : "—"}</StatRow>
                          <StatRow label="Posted">
                            {day.format(collab.createdAt)}
                            {collab.createdBy?.name ? ` · ${collab.createdBy.name}` : ""}
                          </StatRow>
                        </div>
                      </div>
                    </div>
                  )}

                  {tab === "interested" &&
                    (collab.interests.length === 0 ? (
                      <p className="py-8 text-center text-mute">{t.noOne}</p>
                    ) : (
                      <div className="-mx-2.5 overflow-x-auto">
                        <table className="w-full border-collapse text-[0.8125rem]">
                          <thead>
                            <tr className="border-b border-line text-left">
                              {["Member", "Field", "Note", "When", ""].map((h) => (
                                <th key={h} className={`px-2.5 py-2.5 whitespace-nowrap ${kicker}`}>
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {collab.interests.map((i) => (
                              <tr key={i.id} className="border-b border-line align-top last:border-0">
                                <td className="px-2.5 py-3">
                                  <Link href={`/admin/members/${i.user.id}`} className="flex items-center gap-2.5 hover:underline">
                                    <Avatar name={i.user.name} image={photoUrl(i.user)} size={30} />
                                    <span>
                                      <span className="block font-medium">{i.user.name ?? "—"}</span>
                                      {i.user.city && <span className="block text-[0.75rem] text-mute">{i.user.city}</span>}
                                    </span>
                                  </Link>
                                </td>
                                <td className="px-2.5 py-3 text-mute">{i.user.field?.name ?? "—"}</td>
                                <td className="max-w-xs px-2.5 py-3 whitespace-pre-line">{i.note || <span className="text-mute">—</span>}</td>
                                <td className="px-2.5 py-3 whitespace-nowrap text-mute">{when.format(i.createdAt)}</td>
                                <td className="px-2.5 py-3 text-right">
                                  <Link href={`/app/messages/${i.user.id}`} className={btn}>
                                    {t.message}
                                  </Link>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}

                  {tab === "edit" && (
                    <div className="off-form">
                      <CollabForm values={values} cities={browseCities} members={members} />
                    </div>
                  )}

                  {tab === "report" && (
                    <div className="grid gap-6 sm:grid-cols-2">
                      <div>
                        <p className={sub}>Summary</p>
                        <StatRow label="Status">{STAGE[stage].label}</StatRow>
                        <StatRow label="Interested">{collab.interests.length}</StatRow>
                        <StatRow label="This week">{week}</StatRow>
                        {[...byField.entries()]
                          .sort((a, b) => b[1] - a[1])
                          .map(([f, n]) => (
                            <StatRow key={f} label={f}>
                              {n}
                            </StatRow>
                          ))}
                      </div>
                      <div>
                        <p className={sub}>Output</p>
                        <div className="flex flex-col gap-2.5">
                          <a href={`/admin/brand-collabs/export?c=${collab.id}`} download className={`${btnDark} h-[38px] justify-center rounded-[10px] text-[0.8125rem]`}>
                            Export CSV of interested members
                          </a>
                          <Link href="/admin/notifications" className={`${btn} h-[38px] justify-center rounded-[10px] text-[0.8125rem]`}>
                            Send a notification
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-ivory/60 px-[22px] py-3.5">
                  <span className="text-[0.78125rem] text-mute">Last edited {when.format(collab.updatedAt)}</span>
                  <div className="flex items-center gap-2">
                    {stage !== "draft" && <StatusButton id={collab.id} status="draft" label="Move to drafts" />}
                    <DeleteCollabButton id={collab.id} title={collab.title} className={`${btn} text-[#9b2226]`} />
                  </div>
                </div>
              </section>
            );
          })()
        )}
      </div>
    </>
  );
}
