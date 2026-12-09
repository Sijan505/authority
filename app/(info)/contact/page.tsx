import type { Metadata } from "next";
import Link from "next/link";
import { Star } from "@/components/Decor";
import { InquiryButton } from "@/components/Inquiry";
import { site } from "@/config/site";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: copy.contact.heading };

const icon = {
  mail: "M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm0 1 8 6 8-6",
  insta: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm5.5-1.5h.01",
};

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default function ContactPage() {
  const t = copy.contact;
  const ways = [
    { key: "email", label: t.emailLabel, value: site.contactEmail, href: `mailto:${site.contactEmail}`, d: icon.mail, external: false },
    { key: "instagram", label: t.instagramLabel, value: site.instagramHandle, href: site.instagramUrl, d: icon.insta, external: true },
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 md:py-20">
      <header className="text-center">
        <Star className="mx-auto h-7 w-7" />
        <p className="mt-4 text-[0.75rem] font-semibold tracking-[0.28em] text-gold uppercase">{t.kicker}</p>
        <h1 className="mt-3 font-serif text-[2.75rem] leading-[1.05] font-light text-brown md:text-[3.75rem]">{t.heading}</h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-mute">{t.body}</p>
      </header>

      {/* The two ways to reach the team, as large tappable cards. */}
      <ul className="mt-12 grid gap-4 sm:grid-cols-2">
        {ways.map((w) => (
          <li key={w.key}>
            <a
              href={w.href}
              {...(w.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="group flex h-full flex-col rounded-2xl border border-line bg-paper p-6 shadow-[0_1px_0_rgb(0_0_0/0.02)] transition duration-300 hover:-translate-y-0.5 hover:border-gold/60 hover:shadow-[0_18px_40px_-24px_rgb(59_26_18/0.35)]"
            >
              <span className="flex items-center justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-gold-pale text-brown">
                  <Icon d={w.d} />
                </span>
                <span className="text-xl text-mute transition-transform group-hover:translate-x-1 group-hover:text-brown" aria-hidden="true">
                  →
                </span>
              </span>
              <span className="mt-6 text-[0.75rem] font-semibold tracking-[0.2em] text-mute uppercase">{w.label}</span>
              <span className="mt-1 font-serif text-[1.375rem] break-all text-ink group-hover:text-brown sm:text-[1.5rem]">{w.value}</span>
            </a>
          </li>
        ))}
      </ul>

      {/* What people write about, from the intro. */}
      <section aria-labelledby="topics-h" className="mt-12 text-center">
        <h2 id="topics-h" className="text-[0.75rem] font-semibold tracking-[0.24em] text-mute uppercase">
          {t.topicsHeading}
        </h2>
        <ul className="mt-4 flex flex-wrap justify-center gap-2">
          {t.topics.map((x) => (
            <li key={x} className="rounded-full border border-line bg-paper px-4 py-1.5 text-[0.9375rem] text-ink">
              {x}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12 rounded-2xl bg-gold-pale/60 p-8 text-center">
        <h2 className="font-serif text-[1.75rem] leading-tight text-brown">{t.joinHeading}</h2>
        <p className="mx-auto mt-2 max-w-md text-mute">{t.joinBody}</p>
        <InquiryButton className="btn mt-5">{copy.inquiry.cta}</InquiryButton>
      </section>

      {/* The site's only footer line: the website has no footer on other pages. */}
      <p className="mt-16 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-line pt-6 text-[0.875rem] text-mute">
        <span>{copy.footer.rights}</span>
        <span aria-hidden="true">·</span>
        <Link href="/privacy" className="hover:text-ink">
          {copy.footer.privacy}
        </Link>
      </p>
    </main>
  );
}
