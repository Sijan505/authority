import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { AppHeader } from "@/components/AppHeader";
import { CityForm } from "@/components/CityForm";
import { SignInButton, SignOutButton } from "@/components/AuthButtons";
import { InstallApp } from "@/components/InstallApp";
import { MemberCard } from "@/components/MemberCard";
import { PhotoUpload } from "@/components/PhotoUpload";
import { PushToggle } from "@/components/PushToggle";
import { ThemeSwitch } from "@/components/AppTheme";
import { cities, site } from "@/config/site";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { memberNumber } from "@/lib/app";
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
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className="mt-8 scroll-mt-6">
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
  const member = viewer.plan === "PRO";

  // App screens hide the website header, so this is the admins' way into Admin from the app.
  const links = [
    { href: "/admin", label: copy.nav.admin, icon: "admin", show: viewer.isAdmin },
    { href: "/dashboard/membership", label: t.links.membership, icon: "membership", show: true },
    { href: "/dashboard", label: t.links.field, icon: "field", show: true },
    { href: `mailto:${site.contactEmail}`, label: t.links.contact, icon: "contact", show: true },
    { href: "/privacy", label: t.links.privacy, icon: "privacy", show: true },
    { href: "/", label: t.links.website, icon: "website", show: true },
  ].filter((l) => l.show);

  const details = [
    { label: t.membership, value: member ? a.tierMember : t.none },
    ...(number ? [{ label: a.account.number, value: `No. ${number}` }] : []),
    ...(viewer.proExpiresAt ? [{ label: t.expires, value: formatDate(viewer.proExpiresAt) }] : []),
    { label: t.field, value: viewer.user.field?.name ?? "—" },
    { label: "Email", value: viewer.user.email },
  ];

  return (
    <main>
      <AppHeader label={t.heading} />
      <div className="mx-auto max-w-xl px-5 pt-6 pb-12">
        {viewer ? (
          <PhotoUpload name={viewer.user.name} current={photoUrl(viewer.user)} hasUploaded={!!viewer.user.photoUpdatedAt} variant="profile">
            <h1 className="mt-4 font-serif text-[1.875rem] leading-tight">{viewer.user.name ?? a.guest.heading}</h1>
            <p className="mt-0.5 text-[0.875rem] text-mute">{viewer.user.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-[0.75rem] font-medium">
              <span className={`rounded-full px-2.5 py-1 ${member ? "bg-tika text-paper" : "bg-gold-pale text-mute"}`}>{member ? a.tierMember : t.none}</span>
              {number && <span className="rounded-full bg-gold-pale px-2.5 py-1 text-ink">{a.memberNo(number)}</span>}
              {viewer.isAdmin && <span className="rounded-full bg-gold-pale px-2.5 py-1 text-ink">{copy.nav.admin}</span>}
            </div>
          </PhotoUpload>
        ) : (
          <div className="ed-card p-6 text-center">
            <p>{t.signedOut}</p>
            <SignInButton label={a.guest.signIn} callbackUrl="/app" className="btn mt-4 w-full !rounded-full" />
          </div>
        )}

        {/* Membership status and days left (moved here from Home). */}
        <Group id="membership" title={t.membership}>
          <Link href="/dashboard/membership" className="ed-card ed-stat ed-stat-feature ed-lift flex items-center justify-between gap-4 p-5">
            <span className="min-w-0">
              <span className="ed-kicker block">{t.membership}</span>
              <span className="mt-2 block font-serif text-[1.75rem] leading-none">{member ? a.tierMember : viewer.isAdmin ? copy.editorial.planAdmin : t.none}</span>
              <span className="mt-2 block text-[0.875rem] text-mute">
                {member && viewer.daysLeft !== null ? (
                  <>
                    <span className={viewer.showRenewal ? "font-medium text-tika" : "font-medium text-ink"}>{copy.editorial.planDaysLeft(viewer.daysLeft)}</span>
                    {viewer.proExpiresAt && <> · {t.expires} {formatDate(viewer.proExpiresAt)}</>}
                  </>
                ) : (
                  copy.editorial.planUpgrade
                )}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-tika px-3.5 py-1.5 text-[0.8125rem] font-medium text-paper">
              {member ? (viewer.showRenewal ? a.account.renew : a.account.manage) : copy.app.join.cta}
            </span>
          </Link>
        </Group>

        {card && (
          <Group id="card" title={a.card.heading}>
            <MemberCard card={card} />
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
            {!card.qr && <p className="mt-3 text-center text-[0.8125rem] text-mute">{a.card.notMember}</p>}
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

        <Group id="city" title={t.cityHeading}>
          <div className="ed-card p-4">
            <p className="mb-3 text-[0.8125rem] text-mute">{t.cityHint}</p>
            <CityForm city={viewer.user.city} cities={cities} labels={{ city: t.city, save: t.citySave }} />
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
          <InstallApp className="btn btn-alt w-full !rounded-full" />
          <SignOutButton className="ed-card min-h-13 w-full py-3.5 text-center font-medium text-error transition-colors hover:bg-gold-pale/40" callbackUrl="/app" />
        </div>
      </div>
    </main>
  );
}
