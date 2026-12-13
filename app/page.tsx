import Image from "next/image";
import Link from "next/link";
import { InquiryButton, InquiryPrompt } from "@/components/Inquiry";
import { InstallAppButton } from "@/components/InstallGuide";
import { IntroLoader } from "@/components/IntroLoader";
import { Reveal, ScrollWordmark } from "@/components/Motion";
import { Eyebrow, Heading, Lede, Section, Wrap } from "@/components/Sections";
import { copy } from "@/content/copy";
import { getViewer } from "@/lib/access";
import { siteUrl } from "@/lib/site-url";

export default async function Home() {
  const { brand, home } = copy;
  const viewer = await getViewer();

  // Signed-in visitors go to their dashboard; everyone else gets the app (where they sign in).
  const join = (className: string) =>
    viewer ? (
      <Link href="/dashboard" className={className}>
        {copy.nav.dashboard}
      </Link>
    ) : (
      <InstallAppButton className={className} />
    );

  // Tells Google the site's name and logo, for the logo beside it in search results.
  const base = siteUrl();
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Authority",
    url: base,
    logo: `${base}/icons/icon-512.png`,
  };

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }} />
      <IntroLoader />
      <InquiryPrompt />

      {/* Hero */}
      <section className="flex min-h-[calc(100svh-4rem)] flex-col overflow-hidden pt-14 pb-10">
        <Wrap className="flex w-full flex-1 flex-col">
          <div className="rise flex flex-wrap items-baseline justify-between gap-4 [animation-delay:.1s]">
            <p className="text-xs tracking-[0.32em] text-mute uppercase">{home.hero.eyebrow}</p>
            <p lang="ne" className="font-deva text-[clamp(1.125rem,2.4vw,1.75rem)] leading-[1.3] text-tika">
              {home.hero.deva}
            </p>
          </div>

          <div className="mt-auto pt-16">
            <ScrollWordmark
              word={brand.wordmark}
              className="mb-10 font-serif text-[clamp(2.75rem,12vw,9rem)] leading-[.9] font-light whitespace-nowrap"
            />
            <div className="grid items-end gap-10 md:grid-cols-[1.2fr_1fr]">
              <Reveal>
                <p className="mb-4 font-serif text-2xl font-light italic">{brand.tagline}</p>
                <Lede>{home.hero.lede}</Lede>
              </Reveal>
              <Reveal delay={120}>
                <p className="max-w-[56ch]">{home.hero.body}</p>
              </Reveal>
            </div>
            <p className="mt-14 hidden text-xs tracking-[0.32em] text-mute uppercase md:block" aria-hidden="true">
              {home.hero.scroll} ↓
            </p>
          </div>
        </Wrap>
      </section>

      {/* A note from the founder */}
      <Section id="founder-note" className="bg-gold-pale/40">
        <div className="grid gap-12 md:grid-cols-[minmax(0,17rem)_1fr] md:gap-20">
          <Reveal>
            <Eyebrow>{home.founderNote.eyebrow}</Eyebrow>
            <div className="flex items-center gap-5 md:block">
              <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden bg-gold-pale md:mt-2 md:w-full">
                <Image src={copy.about.founder.photo} alt={home.founderNote.name} fill sizes="(min-width: 768px) 272px, 96px" className="object-cover" />
              </div>
              <div className="md:mt-5">
                <p className="font-serif text-[1.5rem] leading-tight font-light">{home.founderNote.name}</p>
                <p className="mt-1 text-sm text-mute">{home.founderNote.role}</p>
              </div>
            </div>
          </Reveal>
          <div>
            <Reveal>
              <h2 className="max-w-[22ch] font-serif text-[clamp(1.875rem,4.6vw,3.25rem)] leading-[1.1] font-light">{home.founderNote.headline}</h2>
            </Reveal>
            <Reveal delay={120}>
              <div className="mt-10 max-w-[44ch] space-y-6 border-t border-ink pt-8 font-serif text-[clamp(1.1875rem,2.2vw,1.5rem)] leading-[1.5] font-light">
                {home.founderNote.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                <p className="wordmark-gradient font-normal">{home.founderNote.emphasis}</p>
                {home.founderNote.after.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </Reveal>
            <Reveal delay={150}>
              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
                <span className="font-serif text-lg italic text-mute">— {home.founderNote.name}</span>
              </div>
            </Reveal>
          </div>
        </div>
      </Section>

      {/* FAQ */}
      <Section id="faq">
        <div className="grid gap-8 md:grid-cols-[1fr_1.2fr] md:gap-16">
          <Heading eyebrow={home.faq.eyebrow} title={home.faq.heading} />
          <Reveal>
            {home.faq.items.map((f) => (
              <details key={f.q} className="group border-b border-line py-5">
                <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 font-serif text-[1.375rem] [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden="true" className="text-mute transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-[62ch]">
                  {f.a}
                  {f.privacyLink && (
                    <>
                      {" "}
                      <Link href="/privacy" className="link">
                        privacy note
                      </Link>
                      .
                    </>
                  )}{" "}
                  <span className="text-sm text-tika">{f.flag}</span>
                </p>
              </details>
            ))}
          </Reveal>
        </div>
      </Section>

      {/* An invitation */}
      <Section panel>
        <Reveal>
          <Eyebrow>{home.join.eyebrow}</Eyebrow>
          <div className="max-w-[44ch] space-y-5 font-serif text-[clamp(1.375rem,2.8vw,2rem)] leading-[1.35] font-light">
            {home.join.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="text-gold">{home.join.heading}</p>
          </div>
        </Reveal>
        <Reveal delay={150}>
          <div className="mt-10 flex flex-wrap gap-3">
            <InquiryButton className="btn btn-light" />
            {join("btn btn-light")}
            <Link href="/contact" className="btn btn-light">
              {home.join.contact}
            </Link>
          </div>
          <p className="mt-20 font-serif text-[clamp(2rem,6vw,3.5rem)] font-light tracking-[0.3em]">{brand.wordmark}</p>
          <p className="mt-3 text-xs tracking-[0.32em] uppercase opacity-70">{brand.tagline}</p>
        </Reveal>
      </Section>
    </main>
  );
}
