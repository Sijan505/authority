import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { AccountMenu, type MenuSection } from "@/components/AccountMenu";
import { BioForm } from "@/components/BioForm";
import { CityForm } from "@/components/CityForm";
import { SignOutButton } from "@/components/AuthButtons";
import { InstallAppButton } from "@/components/InstallGuide";
import { JoinNoticeToggle } from "@/components/JoinNoticeToggle";
import { FlipCard } from "@/components/FlipCard";
import { CardBack, CardFace } from "@/components/MemberCard";
import { PhotoUpload } from "@/components/PhotoUpload";
import { PushToggle } from "@/components/PushToggle";
import { ThemeLabel, ThemeSwitch } from "@/components/AppTheme";
import { site } from "@/config/site";
import { accountText as x } from "@/content/account-page";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { memberNumber } from "@/lib/app";
import { inExchange } from "@/lib/exchange";
import { cardFor } from "@/lib/member-card";
import { photoUrl } from "@/lib/photo";
import { socialCounts } from "@/lib/social";

export const metadata = { title: "Account" };

// Line icons, drawn on a 24×24 grid.
const I = {
  admin: "M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6zM9 12l2 2 4-4",
  card: "M3.5 6h17v12h-17zM3.5 10h17M7 14.5h4",
  membership: "M4 7.5h14.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 18zM4 7.5l11-3.5v3.5M16 13.5h1.5",
  field: "M4 5h16v14H4zM8 9h8M8 12.5h8M8 16h5",
  city: "M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  about: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0",
  phone: "M8 3h8v18H8zM11 18h2",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c1.8.6 3 2.4 3 4.5",
  theme: "M12 21a9 9 0 1 0 0-18v18zM12 3a9 9 0 0 1 0 18",
  exchange: "M7 7.5h11l-3-3M17 16.5H6l3 3",
  star: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
  plus: "M12 5v14M5 12h14",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z",
  contact: "M4 6h16v12H4zM4 7l8 6 8-6",
  problem: "M12 4l9 16H3zM12 10v4M12 17h.01",
  website: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3z",
  privacy: "M7 10V8a5 5 0 0 1 10 0v2M5.5 10h13v10h-13zM12 14v2.5",
};

function Ico({ d, className = "h-[30px] w-[30px]" }: { d: string; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-[10px] bg-gold-pale text-tika ${className}`}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </span>
  );
}

function Chev({ turns }: { turns?: boolean }) {
  return (
    <span className={`text-[1rem] text-mute/70 ${turns ? "transition-transform group-open:rotate-90" : ""}`} aria-hidden="true">
      ›
    </span>
  );
}

/** A small heading over a grouped card. */
function Group({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className="scroll-mt-4">
      <h2 id={id ? `${id}-h` : undefined} className="px-0.5 pt-5 pb-2 text-[0.625rem] tracking-[0.2em] text-mute uppercase">
        {title}
      </h2>
      <div className="divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-paper">{children}</div>
    </section>
  );
}

const rowClass = "flex min-h-13 items-center gap-3 px-3.5 py-3";

/** A row that opens to show a form or switch under it. */
function OpenRow({ id, icon, label, note, value, children }: { id?: string; icon: string; label: string; note?: string; value?: React.ReactNode; children: React.ReactNode }) {
  return (
    <details id={id} className="group scroll-mt-4">
      <summary className={`${rowClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        <Ico d={icon} />
        <span className="min-w-0 flex-1 text-[0.875rem]">
          {label}
          {note && <small className="mt-px block text-[0.6875rem] text-mute">{note}</small>}
        </span>
        {value !== undefined && <span className="max-w-[45%] truncate text-[0.75rem] text-mute">{value}</span>}
        <Chev turns />
      </summary>
      <div className="px-3.5 pt-1 pb-4">{children}</div>
    </details>
  );
}

/** Profile, membership, card and settings; everything else is in the menu. */
export default async function AccountPage() {
  const viewer = await requireAppAccess();
  const t = copy.app.account;
  const a = copy.app;
  const me = viewer.user;
  const [number, card, counts] = await Promise.all([memberNumber(viewer), cardFor(viewer), socialCounts(me.id)]);
  // An admin account has member features but no membership to show or renew.
  const member = viewer.plan === "PRO" && !viewer.staff;
  const exchange = inExchange(viewer);
  const name = me.name ?? a.guest.heading;
  const photo = photoUrl(me);
  const sub = x.memberNo(number, member);
  const unread = counts.notifications;

  // How complete the profile is: a photo, a city and a few lines about them.
  const steps = [
    { done: !!me.photoUpdatedAt || !!photo, href: "#top", label: x.complete.next.photo },
    { done: !!me.city, href: "#city", label: x.complete.next.city },
    { done: !!me.bio, href: "#about", label: x.complete.next.bio },
  ];
  // The name counts too, so a member with nothing else added starts at 25%.
  const pct = Math.round(((steps.filter((s) => s.done).length + 1) / (steps.length + 1)) * 100);
  const nextStep = steps.find((s) => !s.done);

  const menu: MenuSection[] = [
    {
      title: x.menu.account,
      items: [
        { href: "#top", label: x.menu.profile, icon: I.profile },
        ...(card ? [{ href: "#card", label: x.menu.card, icon: I.card }] : []),
        ...(!viewer.staff ? [{ href: "/dashboard/membership", label: x.menu.payments, icon: I.membership }] : []),
        ...(viewer.isAdmin ? [{ href: "/admin", label: copy.nav.admin, icon: I.admin }] : []),
      ],
    },
    {
      title: x.menu.activity,
      items: [
        ...(exchange ? [{ href: "/app/exchange", label: copy.exchange.name, icon: I.exchange }] : []),
        { href: "/app/notifications", label: a.account.alertsShort, icon: I.bell, badge: unread },
        { href: "/app/places/mine", label: x.menu.picks, icon: I.star },
        { href: "/dashboard", label: t.links.field, icon: I.field },
      ],
    },
    {
      title: x.menu.help,
      items: [
        { href: "#preferences", label: x.menu.settings, icon: I.settings },
        { href: "/privacy", label: t.links.privacy, icon: I.privacy },
        { href: `mailto:${site.contactEmail}`, label: t.links.contact, icon: I.contact },
        { href: "/app/account/report", label: copy.problems.link, icon: I.problem },
        { href: "/", label: t.links.website, icon: I.website },
      ],
    },
  ];

  const quick: { href: string; label: string; icon: string; hot?: boolean; badge?: number }[] = [
    exchange ? { href: "/app/exchange/new", label: x.quick.collab, icon: I.exchange, hot: true } : { href: "/app/places/gaas/new", label: x.quick.addPlace, icon: I.plus, hot: true },
    card ? { href: "#card", label: x.quick.card, icon: I.card } : { href: "/dashboard", label: t.links.field, icon: I.field },
    { href: "/app/places/mine", label: x.quick.picks, icon: I.star },
    { href: "/app/notifications", label: x.quick.alerts, icon: I.bell, badge: unread },
  ];

  return (
    <main className="pb-12">
      {/* Top bar: wordmark and the menu. */}
      <header className="border-b border-line pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className="mx-auto flex max-w-xl items-center justify-between px-[18px] pb-3">
          <p className="font-serif text-[1.0625rem] tracking-[0.28em]">
            {copy.brand.wordmark} <span className="text-tika">★</span>
          </p>
          <AccountMenu name={name} image={photo} sub={sub} sections={menu} unread={unread} footer={x.footer} />
        </div>
      </header>

      <div id="top" className="mx-auto max-w-xl scroll-mt-4 px-[18px]">
        {/* Who: photo, name, member number and tags. */}
        <section aria-label={t.heading} className="flex items-center gap-3.5 pt-[18px]">
          <PhotoUpload name={me.name} current={photo} hasUploaded={!!me.photoUpdatedAt} variant="tile" />
          <div className="min-w-0">
            <h1 className="font-serif text-[1.375rem] leading-[1.1] break-words">{name}</h1>
            {sub && <p className="mt-1 text-[0.8125rem] text-mute">{sub}</p>}
            <div className="mt-2 flex flex-wrap gap-1.5 text-[0.6875rem]">
              <span className="rounded-full bg-[#2e1209] px-[9px] py-1 text-[#d9a441]">{viewer.staff ? copy.nav.admin : member ? a.tierMember : t.none}</span>
              {me.field && <span className="rounded-full bg-gold-pale px-[9px] py-1">{me.field.name}</span>}
              {me.city && <span className="rounded-full bg-gold-pale px-[9px] py-1">{me.city}</span>}
            </div>
          </div>
        </section>

        {/* Profile completeness, until it's done. */}
        {nextStep && (
          <Link href={nextStep.href} className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-paper px-3.5 py-3">
            <span
              className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full"
              style={{ background: `conic-gradient(var(--color-tika) 0 ${pct}%, var(--color-gold-pale) ${pct}% 100%)` }}
              aria-hidden="true"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-paper text-[0.6875rem] font-semibold">{pct}%</span>
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-[0.875rem] font-semibold">{x.complete.title(pct)}</b>
              <span className="text-[0.75rem] text-mute">{x.complete.reach(nextStep.label)}</span>
            </span>
            <span className="shrink-0 text-[0.75rem] font-semibold text-tika">{x.complete.finish}</span>
          </Link>
        )}

        {/* Membership strip. */}
        <Link
          href={viewer.staff && !member ? "/admin" : "/dashboard/membership"}
          id="membership"
          className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-[linear-gradient(120deg,#2e1209,#4a2412_60%,#6b4316)] px-4 py-3.5 text-[#fcfbf0]"
        >
          <span className="min-w-0">
            <small className="block text-[0.625rem] tracking-[0.2em] text-[#e6cf9a] uppercase">{x.plan.kicker(member, viewer.staff)}</small>
            <b className="mt-0.5 block font-serif text-[1.25rem] font-normal">
              {member && viewer.daysLeft !== null ? x.plan.daysLeft(viewer.daysLeft) : viewer.staff && !member ? x.plan.admin : x.plan.none}
            </b>
            {member && viewer.proExpiresAt && (
              <span className="mt-0.5 block text-[0.6875rem] text-[#d7cbb6]">
                {t.expires} {formatDate(viewer.proExpiresAt)}
              </span>
            )}
          </span>
          <span className={`shrink-0 rounded-full border px-3 py-1.5 text-[0.75rem] ${viewer.showRenewal || !member ? "border-[#d9a441] bg-[#d9a441] text-[#2e1209]" : "border-white/35"}`}>
            {member ? (viewer.showRenewal ? a.account.renew : a.account.manage) : viewer.staff ? copy.app.adminPanel : copy.app.join.cta}
          </span>
        </Link>

        {/* Quick actions. */}
        <nav aria-label={a.account.more} className="mt-3.5 grid grid-cols-4 gap-2">
          {quick.map((q) => (
            <Link
              key={q.label}
              href={q.href}
              className={`relative rounded-2xl border px-1 py-3 text-center text-[0.6875rem] leading-tight ${q.hot ? "border-[#b07a14] bg-[#b07a14] text-white" : "border-line bg-paper text-ink/85"}`}
            >
              <Ico d={q.icon} className={`mx-auto mb-1.5 h-[34px] w-[34px] rounded-xl ${q.hot ? "!bg-white/20 !text-white" : ""}`} />
              {q.label}
              {!!q.badge && <span className="absolute top-1.5 right-1.5 rounded-full bg-error px-1.5 text-[0.5625rem] leading-4 text-white">{q.badge}</span>}
            </Link>
          ))}
        </nav>

        <Group title={x.sections.details}>
          <div className={rowClass}>
            <Ico d={I.field} />
            <span className="flex-1 text-[0.875rem]">{t.field}</span>
            <span className="truncate text-[0.75rem] text-mute">{me.field?.name ?? "—"}</span>
          </div>
          <OpenRow id="city" icon={I.city} label={t.city} value={me.city ?? "—"}>
            <p className="mb-3 text-[0.8125rem] text-mute">{t.cityHint}</p>
            <CityForm city={me.city} labels={{ city: t.city, save: t.citySave }} />
          </OpenRow>
          <OpenRow id="about" icon={I.about} label={t.bioHeading} note={x.aboutNote}>
            <p className="mb-3 text-[0.8125rem] text-mute">{t.bioHint}</p>
            <BioForm bio={me.bio ?? null} labels={{ heading: t.bioHeading, placeholder: t.bioPlaceholder, save: t.bioSave }} />
          </OpenRow>
        </Group>

        {card && (
          <Group id="card" title={x.sections.card}>
            <div className="px-3.5 pt-4 pb-3">
              <FlipCard front={<CardFace card={card} />} back={<CardBack card={card} />} label={a.card.flipLabel} hint={a.card.flip} />
              {!card.qr && !card.admin && <p className="mt-3 text-center text-[0.8125rem] text-mute">{a.card.notMember}</p>}
            </div>
            {card.qr && (
              <OpenRow icon={I.qr} label={a.account.showQr}>
                {/* A large copy of the QR, easy for a venue to scan off the screen. */}
                <div
                  className="card-qr mx-auto h-56 w-56 rounded-2xl bg-[var(--brand-paper)] p-4 ring-1 ring-line ring-inset"
                  role="img"
                  aria-label={a.card.qrLabel}
                  dangerouslySetInnerHTML={{ __html: card.qr }}
                />
                <p className="mt-3 text-center text-[0.8125rem] text-mute">{a.card.hint}</p>
              </OpenRow>
            )}
          </Group>
        )}

        <Group id="preferences" title={x.sections.preferences}>
          <Link href="/app/notifications" className={rowClass}>
            <Ico d={I.bell} />
            <span className="flex-1 text-[0.875rem]">{a.account.alertsShort}</span>
            {unread > 0 && <span className="rounded-full bg-error px-[7px] py-0.5 text-[0.625rem] text-white">{unread}</span>}
            <Chev />
          </Link>
          <OpenRow icon={I.phone} label={x.phone} note={x.phoneNote}>
            <PushToggle />
          </OpenRow>
          {/* Only members and admins open the app (requireAppAccess), so guests never see or get it. */}
          <div className="flex gap-3 px-3.5 py-3">
            <Ico d={I.people} />
            <div className="min-w-0 flex-1 text-[0.875rem] [&_.font-medium]:font-normal">
              <JoinNoticeToggle initial={me.notifyNewMembers} />
            </div>
          </div>
          <OpenRow icon={I.theme} label={a.theme.heading} value={<ThemeLabel />}>
            <ThemeSwitch />
          </OpenRow>
        </Group>

        <div className="mt-5">
          <InstallAppButton className="btn btn-alt w-full !rounded-full" />
        </div>
        <SignOutButton
          className="mt-3 block min-h-12 w-full rounded-[18px] border border-line bg-paper py-3 text-center text-[0.875rem] font-semibold text-error"
          callbackUrl="/app"
          label={x.logOut}
        />
        <p className="pt-3 text-center text-[0.625rem] tracking-[0.06em] text-mute">{x.footer}</p>
      </div>
    </main>
  );
}
