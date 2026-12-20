import Link from "next/link";
import { SignOutButton } from "@/components/AuthButtons";
import { Star } from "@/components/Decor";
import { InquiryButton } from "@/components/Inquiry";
import { HAS_ACCOUNT_KEY } from "@/config/site";
import { InstallAppButton } from "@/components/InstallGuide";
import { MobileMenu } from "@/components/MobileMenu";
import { copy } from "@/content/copy";
import { getViewer } from "@/lib/access";

const publicLinks = [
  { href: "/platform", label: copy.nav.platform },
  { href: "/founder-circle", label: copy.nav.founderCircle },
  { href: "/about", label: copy.nav.about },
  { href: "/#faq", label: copy.nav.faq },
];

/** Signed in: remember on this browser that they have an account (see app/layout.tsx). */
const MARK_HAS_ACCOUNT = `try{localStorage.setItem("${HAS_ACCOUNT_KEY}","1");document.documentElement.classList.add("has-account")}catch(e){}`;

export async function SiteHeader() {
  const viewer = await getViewer();
  const account = viewer ? (
    <>
      <Link href="/dashboard" className="nav-link text-ink">
        {copy.nav.dashboard}
      </Link>
      {viewer.isAdmin && (
        <Link href="/admin" className="nav-link">
          {copy.nav.admin}
        </Link>
      )}
      <SignOutButton className="nav-link text-left" />
      <InstallAppButton className="btn btn-sm" />
    </>
  ) : (
    <>
      <InquiryButton className="nav-link text-ink">{copy.inquiry.cta}</InquiryButton>
      <InstallAppButton className="btn btn-sm" />
    </>
  );

  return (
    <header className="site-header sticky top-0 z-50 border-b border-line bg-ivory">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6">
        {viewer && <script dangerouslySetInnerHTML={{ __html: MARK_HAS_ACCOUNT }} />}
        <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5" aria-label="Authority home">
          <Star className="h-5 w-5 sm:h-6 sm:w-6" />
          <span className="wordmark-gradient font-serif text-lg tracking-[0.22em] min-[380px]:text-xl min-[380px]:tracking-[0.32em]">{copy.brand.wordmark}</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-5 xl:flex">
          {publicLinks.map((l) => (
            <Link key={l.href} href={l.href} className="nav-link">
              {l.label}
            </Link>
          ))}
          <span className="h-5 w-px bg-line" aria-hidden="true" />
          {account}
        </nav>

        <MobileMenu label={copy.nav.menu}>
          {publicLinks.map((l) => (
            <Link key={l.href} href={l.href} className="nav-link">
              {l.label}
            </Link>
          ))}
          <div className="mt-6 flex flex-col">{account}</div>
        </MobileMenu>
      </div>
    </header>
  );
}
