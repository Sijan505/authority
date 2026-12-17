import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { BioForm } from "@/components/BioForm";
import { CityForm } from "@/components/CityForm";
import { SignOutButton } from "@/components/AuthButtons";
import { InstallAppButton } from "@/components/InstallGuide";
import { JoinNoticeToggle } from "@/components/JoinNoticeToggle";
import { FlipCard } from "@/components/FlipCard";
import { CardBack, CardFace } from "@/components/MemberCard";
import { PhotoUpload } from "@/components/PhotoUpload";
import { PushToggle } from "@/components/PushToggle";
import { ShareProfile } from "@/components/ShareProfile";
import { ThemeSwitch } from "@/components/AppTheme";
import { site } from "@/config/site";
import { accountText as x } from "@/content/account-page";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { memberNumber } from "@/lib/app";
import { db } from "@/lib/db";
import { inExchange } from "@/lib/exchange";
import { cardFor } from "@/lib/member-card";
import { photoUrl } from "@/lib/photo";

export const metadata = { title: "Account" };

/** A numbered section of the register: "I. Your details", with an optional note on the right. */
function Section({ no, title, note, id, children }: { no: string; title: string; note?: React.ReactNode; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className="scroll-mt-6 pt-7">
      <div className="flex items-baseline gap-2.5 border-b border-ink pb-1.5">
        <span className="font-serif text-[0.9375rem] text-tika italic" aria-hidden="true">
          {no}.
        </span>
        <h2 id={id ? `${id}-h` : undefined} className="font-serif text-[1.25rem] leading-tight">
          {title}
        </h2>
        {note && <span className="ml-auto text-[0.6875rem] tracking-[0.14em] text-mute uppercase">{note}</span>}
      </div>
      {children}
    </section>
  );
}

const lineClass = "flex min-h-13 items-center justify-between gap-4 border-b border-line py-3";

/** A row of the register that opens another screen. */
function LinkLine({ href, label, note, value }: { href: string; label: string; note?: string; value?: string }) {
  return (
    <Link href={href} className={`${lineClass} transition-colors hover:bg-gold-pale/30`}>
      <span className="min-w-0">
        <span className="block text-[0.9375rem]">{label}</span>
        {note && <span className="mt-0.5 block font-serif text-[0.8125rem] text-mute italic">{note}</span>}
      </span>
      <span className="flex shrink-0 items-baseline gap-2 font-serif text-[1rem] text-ink/80">
        {value}
        <span className="text-tika" aria-hidden="true">
          ›
        </span>
      </span>
    </Link>
  );
}

/** Profile, membership, settings and the links that live on the website, laid out as a members' register. */
export default async function AccountPage() {
  const viewer = await requireAppAccess();
  const t = copy.app.account;
  const a = copy.app;
  const me = viewer.user;
  const [number, card, picks, collabs] = await Promise.all([
    memberNumber(viewer),
    cardFor(viewer),
    db.place.count({ where: { addedById: me.id, status: "published", deletedAt: null } }),
    db.exchangePost.count({ where: { userId: me.id, status: "APPROVED" } }),
  ]);
  // An admin account has member features but no membership to show or renew.
  const member = viewer.plan === "PRO" && !viewer.staff;
  const exchange = inExchange(viewer);

  const words = (me.name ?? a.guest.heading).trim().split(/\s+/);
  const first = words[0];
  const rest = words.slice(1).join(" ");
  const sub = x.sub(me.field?.name ?? null, me.city ?? null);

  // Share of the membership period left, for the bar (a year unless under a month is left).
  const left = viewer.daysLeft ?? 0;
  const progress = member ? Math.max(4, Math.min(100, Math.round((left / (left <= 31 ? 31 : 365)) * 100))) : 0;
  const certHref = viewer.staff && !member ? "/admin" : "/dashboard/membership";

  const actionCell = "flex min-h-11 items-center justify-center border-r border-ink px-1 text-center text-[0.6875rem] tracking-[0.12em] uppercase last:border-r-0";

  return (
    <main className="pb-12">
      {/* Masthead: the wordmark and the member's place in the register. */}
      <header className="pt-[calc(env(safe-area-inset-top)+1.25rem)]">
        <div className="mx-auto max-w-xl px-5">
          <div className="flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
            <p className="font-serif text-[1.0625rem] tracking-[0.28em]">
              {copy.brand.wordmark} <span className="text-tika">★</span>
            </p>
            <p className="truncate font-serif text-[0.6875rem] text-mute italic">{x.register(number)}</p>
          </div>
          <div className="mt-[3px] h-px bg-line" />
        </div>
      </header>

      <div className="mx-auto max-w-xl px-5">
        {/* The dossier: name, a line on what they do, the photo seal and a small ledger. */}
        <section aria-label={t.heading} className="pt-6">
          <p className="text-[0.625rem] tracking-[0.3em] text-tika uppercase">{x.eyebrow(me.city ?? null, viewer.staff)}</p>
          <h1 className="mt-2 font-serif text-[2.5rem] leading-[1.02] tracking-[-0.01em] break-words">
            {first}
            {rest && (
              <>
                <br />
                <i className="font-normal text-ink/80">{rest}</i>
              </>
            )}
          </h1>
          {sub && <p className="mt-2 font-serif text-[0.875rem] leading-[1.45] text-mute italic">{sub}</p>}

          <div className="mt-5 flex items-start gap-4">
            <PhotoUpload name={me.name} current={photoUrl(me)} hasUploaded={!!me.photoUpdatedAt} variant="seal" />
            <dl className="mt-1 min-w-0 flex-1 border-y border-ink">
              {[
                { k: x.ledger.picks, v: picks },
                { k: x.ledger.collabs, v: collabs },
                { k: x.ledger.since, v: me.createdAt.getFullYear() },
              ].map((r, i) => (
                <div key={r.k} className={`flex items-baseline justify-between gap-2 py-[7px] ${i ? "border-t border-dotted border-line" : ""}`}>
                  <dt className="text-[0.6875rem] tracking-[0.18em] text-mute uppercase">{r.k}</dt>
                  <dd className="font-serif text-[1.0625rem] tabular-nums">{r.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-5 grid auto-cols-fr grid-flow-col border border-ink">
            <Link href="#about" className={actionCell}>
              {x.actions.edit}
            </Link>
            {exchange ? (
              <Link href="/app/exchange/new" className={`${actionCell} bg-ink text-[#d9a441]`}>
                {x.actions.collab}
              </Link>
            ) : card ? (
              <Link href="#card" className={`${actionCell} bg-ink text-[#d9a441]`}>
                {x.actions.card}
              </Link>
            ) : null}
            <ShareProfile path={`/app/members/${me.id}`} title={x.actions.shareTitle(me.name ?? site.name)} label={x.actions.share} copiedLabel={x.actions.copied} className={actionCell} />
          </div>
        </section>

        {/* The certificate: membership, days left, a bar for the time remaining and the next step. */}
        <Link href={certHref} id="membership" className="relative mt-6 block scroll-mt-6 border border-tika bg-gold-pale/40 px-[18px] pt-4 pb-3.5">
          <span className="pointer-events-none absolute inset-1 border border-tika/45" aria-hidden="true" />
          <span className="relative block pr-20">
            <span className="block text-[0.625rem] tracking-[0.28em] text-tika uppercase">{x.cert.kicker(member, viewer.staff)}</span>
            <span className="mt-1 block font-serif text-[1.5rem] leading-tight">{me.name ?? a.guest.heading}</span>
            <span className="mt-0.5 block font-serif text-[0.875rem] text-ink/80 italic">
              {member && viewer.daysLeft !== null ? x.cert.daysLeft(viewer.daysLeft) : viewer.staff && !member ? x.cert.admin : x.cert.none}
            </span>
          </span>
          {member && (
            <span
              className="absolute top-3.5 right-4 flex h-[70px] w-[70px] -rotate-12 flex-col items-center justify-center rounded-full border-2 border-error text-center text-[0.5625rem] leading-[1.2] font-bold tracking-[0.14em] text-error opacity-80"
              aria-hidden="true"
            >
              {x.cert.stamp(number).map((l) => (
                <span key={l}>{l}</span>
              ))}
            </span>
          )}
          {member && (
            <span className="relative mt-3 block h-0.5 bg-line" aria-hidden="true">
              <span className={`absolute inset-y-0 left-0 ${viewer.showRenewal ? "bg-error" : "bg-tika"}`} style={{ width: `${progress}%` }} />
            </span>
          )}
          <span className="relative mt-2 flex items-baseline justify-between gap-3 text-[0.6875rem] text-mute">
            <span>
              {member && viewer.proExpiresAt ? (
                <>
                  {t.expires} <span className="border-b border-ink text-ink">{formatDate(viewer.proExpiresAt)}</span>
                </>
              ) : null}
            </span>
            <span className="shrink-0 text-ink">
              {member ? (viewer.showRenewal ? a.account.renew : a.account.manage) : viewer.staff ? copy.app.adminPanel : copy.app.join.cta} ›
            </span>
          </span>
        </Link>

        <Section no="I" title={x.sections.details}>
          <dl>
            <div className={lineClass}>
              <dt className="text-[0.9375rem]">{t.field}</dt>
              <dd className="min-w-0 truncate font-serif text-[1rem] text-ink/80">{me.field?.name ?? "—"}</dd>
            </div>
            <details id="city" className="group scroll-mt-6 border-b border-line">
              <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
                <span className="text-[0.9375rem]">{t.city}</span>
                <span className="flex items-baseline gap-2 font-serif text-[1rem] text-ink/80">
                  {me.city ?? "—"}
                  <span className="text-tika transition-transform group-open:rotate-90" aria-hidden="true">
                    ›
                  </span>
                </span>
              </summary>
              <div className="pb-4">
                <p className="mb-3 text-[0.8125rem] text-mute">{t.cityHint}</p>
                <CityForm city={me.city} labels={{ city: t.city, save: t.citySave }} />
              </div>
            </details>
            <div className={lineClass}>
              <dt className="shrink-0">
                <span className="block text-[0.9375rem]">Email</span>
                <span className="mt-0.5 block font-serif text-[0.8125rem] text-mute italic">{x.emailNote}</span>
              </dt>
              <dd className="min-w-0 truncate font-serif text-[1rem] text-ink/80">{me.email}</dd>
            </div>
          </dl>
        </Section>

        <Section no="II" title={x.sections.about} note={x.aboutMax} id="about">
          {me.bio ? (
            <p className="pt-3 font-serif text-[1rem] leading-[1.55] whitespace-pre-line text-ink/85 first-letter:float-left first-letter:pt-1 first-letter:pr-1 first-letter:text-[2.75rem] first-letter:leading-[0.9] first-letter:text-tika">
              {me.bio}
            </p>
          ) : (
            <p className="pt-3 font-serif text-[0.9375rem] text-mute italic">{x.aboutEmpty}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1 text-[0.6875rem] tracking-[0.2em] text-mute uppercase">
            <span className="text-ink">{viewer.staff ? copy.nav.admin : member ? a.tierMember : t.none}</span>
            {me.field && <span>{me.field.name}</span>}
            {me.city && <span>{me.city}</span>}
          </div>
          <details className="group mt-3" open={!me.bio}>
            <summary className="inline-flex min-h-10 cursor-pointer list-none items-center text-[0.6875rem] tracking-[0.16em] text-tika uppercase group-open:hidden [&::-webkit-details-marker]:hidden">
              {x.editAbout} ›
            </summary>
            <div className="pt-1">
              <p className="mb-3 text-[0.8125rem] text-mute">{t.bioHint}</p>
              <BioForm bio={me.bio ?? null} labels={{ heading: t.bioHeading, placeholder: t.bioPlaceholder, save: t.bioSave }} />
            </div>
          </details>
        </Section>

        {card && (
          <Section no="III" title={x.sections.card} id="card">
            <div className="pt-4">
              <FlipCard front={<CardFace card={card} />} back={<CardBack card={card} />} label={a.card.flipLabel} hint={a.card.flip} />
            </div>
            {card.qr && (
              <details className="group mt-3 border-b border-line">
                <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between py-3 [&::-webkit-details-marker]:hidden">
                  <span className="text-[0.9375rem]">{a.account.showQr}</span>
                  <span className="text-tika transition-transform group-open:rotate-90" aria-hidden="true">
                    ›
                  </span>
                </summary>
                <div className="pt-2 pb-5">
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
          </Section>
        )}

        <Section no={card ? "IV" : "III"} title={x.sections.activity}>
          {exchange && <LinkLine href="/app/exchange" label={copy.exchange.name} note={x.activity.exchangeNote} />}
          <LinkLine href="/app/places/mine" label={x.activity.places} note={x.activity.placesNote} />
          <LinkLine href="/dashboard" label={t.links.field} />
          <LinkLine href="/app/notifications" label={x.activity.alerts} note={x.activity.alertsNote} />
        </Section>

        {/* The ribbon: the one thing to do next, in gold. */}
        <Link
          href={exchange ? "/app/exchange/new" : "/app/places/gaas/new"}
          className="relative mt-7 mr-2.5 flex items-center justify-between bg-[#b07a14] px-[18px] py-3.5 text-white"
        >
          <span>
            <span className="mb-0.5 block text-[0.6875rem] tracking-[0.14em] uppercase opacity-85">{exchange ? x.collab.kicker : x.addPlace.kicker}</span>
            <span className="font-serif text-[1.125rem]">{exchange ? x.collab.line : x.addPlace.line}</span>
          </span>
          <span className="text-[1.25rem]" aria-hidden="true">
            →
          </span>
          {/* The ribbon's folded tail. */}
          <span
            className="absolute inset-y-0 -right-2.5 w-2.5"
            style={{ background: "linear-gradient(135deg,transparent 50%,#7a4e0a 50%) top/10px 50% no-repeat,linear-gradient(225deg,transparent 50%,#7a4e0a 50%) bottom/10px 50% no-repeat" }}
            aria-hidden="true"
          />
        </Link>

        <Section no={card ? "V" : "IV"} title={x.sections.settings}>
          <div className="border-b border-line py-4">
            <p className="mb-3 text-[0.9375rem]">{a.theme.heading}</p>
            <ThemeSwitch />
          </div>
          <div className="border-b border-line py-4">
            <PushToggle />
          </div>
          {/* Only members and admins open the app (requireAppAccess), so guests never see or get it. */}
          <div className="border-b border-line py-4">
            <JoinNoticeToggle initial={me.notifyNewMembers} />
          </div>
          {!viewer.staff && <LinkLine href="/dashboard/membership" label={t.links.membership} />}
          <LinkLine href="/privacy" label={t.links.privacy} />
          {viewer.isAdmin && <LinkLine href="/admin" label={copy.nav.admin} />}
        </Section>

        <Section no={card ? "VI" : "V"} title={x.sections.support}>
          <LinkLine href={`mailto:${site.contactEmail}`} label={t.links.contact} />
          <LinkLine href="/app/account/report" label={copy.problems.link} />
          <LinkLine href="/" label={t.links.website} />
        </Section>

        <div className="mt-8">
          <InstallAppButton className="btn btn-alt w-full !rounded-full" />
        </div>
        <SignOutButton className="mt-3 block min-h-12 w-full py-3 text-center font-serif text-[0.9375rem] text-error italic hover:underline" callbackUrl="/app" label={x.logOut} />
        <p className="pt-1 text-center text-[0.625rem] tracking-[0.2em] text-mute uppercase">{x.footer}</p>
      </div>
    </main>
  );
}
