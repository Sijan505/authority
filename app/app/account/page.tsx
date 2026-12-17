import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { AppHeader } from "@/components/AppHeader";
import { BioForm } from "@/components/BioForm";
import { CityForm } from "@/components/CityForm";
import { SignOutButton } from "@/components/AuthButtons";
import { InstallAppButton } from "@/components/InstallGuide";
import { JoinNoticeToggle } from "@/components/JoinNoticeToggle";
import { FlipCard } from "@/components/FlipCard";
import { CardBack, CardFace } from "@/components/MemberCard";
import { PhotoUpload } from "@/components/PhotoUpload";
import { PushToggle } from "@/components/PushToggle";
import { ThemeSwitch } from "@/components/AppTheme";
import { site } from "@/config/site";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { memberNumber } from "@/lib/app";
import { inExchange } from "@/lib/exchange";
import { cardFor } from "@/lib/member-card";
import { photoUrl } from "@/lib/photo";

export const metadata = { title: "Account" };

// Line icons for the link rows.
const ICONS: Record<string, string> = {
  admin: "M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6zM9 12l2 2 4-4",
  membership: "M3.5 7h17v11h-17zM3.5 10.5h17M7 15h4",
  field: "M4 5h16v14H4zM8 9h8M8 12.5h8M8 16h5",
  contact: "M4 6h16v12H4zM4 7l8 6 8-6",
  privacy: "M7 10V8a5 5 0 0 1 10 0v2M5.5 10h13v10h-13zM12 14v2.5",
  website: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3z",
  problem: "M12 4l9 16H3zM12 10v4M12 17h.01",
  exchange: "M7 7.5h11l-3-3M17 16.5H6l3 3",
};

function RowIcon({ d }: { d: string }) {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-pale text-tika">
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </span>
  );
}

/** A small heading above a grouped card, like a phone's settings screen. */
function Group({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className="mt-8 scroll-mt-20">
      <h2 id={id ? `${id}-h` : undefined} className="ed-kicker mb-2 px-1">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Profile, membership card, settings and the links that live on the website. */
export default async function AccountPage() {
  const viewer = await requireAppAccess();
  const t = copy.app.account;
  const a = copy.app;
  const [number, card] = await Promise.all([memberNumber(viewer), cardFor(viewer)]);
  // An admin account has member features but no membership to show or renew.
  const member = viewer.plan === "PRO" && !viewer.staff;

  // App screens hide the website header, so this is the admins' way into Admin from the app.
  const links = [
    { href: "/admin", label: copy.nav.admin, icon: "admin", show: viewer.isAdmin },
    { href: "/app/exchange", label: copy.exchange.name, icon: "exchange", show: inExchange(viewer) },
    { href: "/dashboard/membership", label: t.links.membership, icon: "membership", show: !viewer.staff },
    { href: "/dashboard", label: t.links.field, icon: "field", show: true },
    { href: "/app/account/report", label: copy.problems.link, icon: "problem", show: true },
    { href: `mailto:${site.contactEmail}`, label: t.links.contact, icon: "contact", show: true },
    { href: "/privacy", label: t.links.privacy, icon: "privacy", show: true },
    { href: "/", label: t.links.website, icon: "website", show: true },
  ].filter((l) => l.show);

  const details = [
    { label: t.field, value: viewer.user.field?.name ?? "—" },
    { label: t.city, value: viewer.user.city ?? "—" },
    { label: "Email", value: viewer.user.email },
  ];
  // Share of the membership period left, for the bar on the cover (a year unless under a month is left).
  const left = viewer.daysLeft ?? 0;
  const progress = member ? Math.max(4, Math.min(100, Math.round((left / (left <= 31 ? 31 : 365)) * 100))) : 0;

  return (
    <main>
      <AppHeader label={t.heading} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-12">
        {/* The cover: photo, name and membership with days left, on the dark card used on Home. */}
        <section aria-label={t.heading} className="home-hero acct-cover relative overflow-hidden rounded-[28px] px-5 pt-7 pb-5">
          <PhotoUpload name={viewer.user.name} current={photoUrl(viewer.user)} hasUploaded={!!viewer.user.photoUpdatedAt} variant="profile">
            <h1 className="mt-4 font-serif text-[2rem] leading-tight">{viewer.user.name ?? a.guest.heading}</h1>
            <p className="mt-0.5 max-w-full truncate text-[0.875rem] text-mute">{viewer.user.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-[0.75rem] font-medium">
              {(member || !viewer.staff) && (
                <span className={`rounded-full px-2.5 py-1 ${member ? "bg-[#e2b65a] text-[#1d1b18]" : "bg-white/10"}`}>{member ? a.tierMember : t.none}</span>
              )}
              {number && <span className="rounded-full bg-white/10 px-2.5 py-1">{a.memberNo(number)}</span>}
              {viewer.user.field && <span className="rounded-full bg-white/10 px-2.5 py-1">{viewer.user.field.name}</span>}
              {viewer.staff && <span className="rounded-full bg-white/10 px-2.5 py-1">{copy.nav.admin}</span>}
            </div>
          </PhotoUpload>

          {inExchange(viewer) && (
            <div className="mt-4 text-center">
              <Link href="/app/exchange/new" className="inline-flex min-h-10 items-center rounded-full bg-[#e2b65a] px-5 text-[0.875rem] font-medium text-[#1d1b18]">
                {copy.exchange.openToCollab}
              </Link>
            </div>
          )}

          {/* Membership: days left, a bar for the time remaining and the next step. */}
          <Link href={viewer.staff && !member ? "/admin" : "/dashboard/membership"} id="membership" className="mt-6 block scroll-mt-6 rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10 transition-colors hover:bg-white/[0.11]">
            <span className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-[0.6875rem] font-medium tracking-[0.18em] text-mute uppercase">{t.membership}</span>
                <span className="mt-1 block font-serif text-[1.25rem] leading-tight">
                  {member && viewer.daysLeft !== null ? copy.editorial.planDaysLeft(viewer.daysLeft) : viewer.staff && !member ? copy.editorial.planAdmin : copy.editorial.planUpgrade}
                </span>
              </span>
              <span className={`shrink-0 rounded-full px-3.5 py-1.5 text-[0.8125rem] font-medium ${viewer.showRenewal || !member ? "bg-[#d9ac52] text-[#3b1a12]" : "bg-white/15"}`}>
                {member ? (viewer.showRenewal ? a.account.renew : a.account.manage) : viewer.staff ? copy.app.adminPanel : copy.app.join.cta}
              </span>
            </span>
            {member && (
              <>
                <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                  <span className={`block h-full rounded-full ${viewer.showRenewal ? "bg-[#d9ac52]" : "bg-[#e2b65a]"}`} style={{ width: `${progress}%` }} />
                </span>
                {viewer.proExpiresAt && (
                  <span className="mt-2 block text-[0.8125rem] text-mute">
                    {t.expires} {formatDate(viewer.proExpiresAt)}
                  </span>
                )}
              </>
            )}
          </Link>
        </section>

        {/* Shortcuts to the screens people open most from here. */}
        <nav aria-label={a.account.more} className="mt-5 grid grid-cols-3 gap-3">
          {[
            card ? { href: "#card", label: a.account.cardShort, d: "M3.5 6h17v12h-17zM3.5 10h17M7 14.5h4" } : { href: "/dashboard/membership", label: t.links.membership, d: ICONS.membership },
            { href: "/dashboard", label: t.links.field, d: ICONS.field },
            { href: "/app/notifications", label: a.account.alertsShort, d: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" },
          ].map((x) => (
            <Link key={x.href} href={x.href} className="ed-card ed-lift flex flex-col items-center gap-2 px-2 py-4 text-center">
              <RowIcon d={x.d} />
              <span className="text-[0.8125rem] leading-tight font-medium">{x.label}</span>
            </Link>
          ))}
        </nav>

        {card && (
          <Group id="card" title={a.card.heading}>
            <FlipCard front={<CardFace card={card} />} back={<CardBack card={card} />} label={a.card.flipLabel} hint={a.card.flip} />
            {card.qr && (
              <details className="ed-card group mt-4 overflow-hidden">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-3">
                    <RowIcon d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2" />
                    <span className="font-medium">{a.account.showQr}</span>
                  </span>
                  <span className="text-mute transition-transform group-open:rotate-90" aria-hidden="true">
                    ›
                  </span>
                </summary>
                <div className="border-t border-line px-4 pt-5 pb-5">
                  {/* A large copy of the QR, easy for a venue to scan off the screen. */}
                  <div
                    className="card-qr mx-auto h-56 w-56 rounded-2xl bg-[var(--brand-paper)] p-4 ring-1 ring-line ring-inset"
                    role="img"
                    aria-label={a.card.qrLabel}
                    dangerouslySetInnerHTML={{ __html: card.qr }}
                  />
                  <p className="mt-3 text-center text-[0.8125rem] text-mute">{a.card.hint}</p>
                </div>
              </details>
            )}
            {!card.qr && !card.admin && <p className="mt-3 text-center text-[0.8125rem] text-mute">{a.card.notMember}</p>}
          </Group>
        )}

        <Group title={a.account.details}>
          <dl className="ed-card divide-y divide-line">
            {details.map((d) => (
              <div key={d.label} className="flex min-h-13 items-center justify-between gap-4 px-4 py-3">
                <dt className="text-[0.875rem] text-mute">{d.label}</dt>
                <dd className="min-w-0 truncate text-right text-[0.9375rem]">{d.value}</dd>
              </div>
            ))}
          </dl>
        </Group>

        <Group id="about" title={t.bioHeading}>
          <div className="ed-card p-4">
            <p className="mb-3 text-[0.8125rem] text-mute">{t.bioHint}</p>
            <BioForm bio={viewer.user.bio ?? null} labels={{ heading: t.bioHeading, placeholder: t.bioPlaceholder, save: t.bioSave }} />
          </div>
        </Group>

        <Group id="city" title={t.cityHeading}>
          <div className="ed-card p-4">
            <p className="mb-3 text-[0.8125rem] text-mute">{t.cityHint}</p>
            <CityForm city={viewer.user.city} labels={{ city: t.city, save: t.citySave }} />
          </div>
        </Group>

        <Group title={a.account.preferences}>
          <div className="ed-card divide-y divide-line">
            <div className="p-4">
              <p className="mb-3 font-medium">{a.theme.heading}</p>
              <ThemeSwitch />
            </div>
            <div className="p-4">
              <PushToggle />
            </div>
            {/* Only members and admins open the app (requireAppAccess), so guests never see or get it. */}
            <div className="p-4">
              <JoinNoticeToggle initial={viewer.user.notifyNewMembers} />
            </div>
          </div>
        </Group>

        <Group title={a.account.more}>
          <ul className="ed-card divide-y divide-line overflow-hidden">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="flex min-h-14 items-center gap-3 px-4 py-2 transition-colors hover:bg-gold-pale/40">
                  <RowIcon d={ICONS[l.icon]} />
                  <span className="flex-1">{l.label}</span>
                  <span className="text-mute" aria-hidden="true">
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Group>

        <div className="mt-8 flex flex-col gap-3">
          <InstallAppButton className="btn btn-alt w-full !rounded-full" />
          <SignOutButton className="ed-card min-h-13 w-full py-3.5 text-center font-medium text-error transition-colors hover:bg-gold-pale/40" callbackUrl="/app" />
        </div>
      </div>
    </main>
  );
}
