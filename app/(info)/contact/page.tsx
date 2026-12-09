import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHeading } from "@/components/Decor";
import { site } from "@/config/site";
import { copy } from "@/content/copy";

export const metadata: Metadata = { title: copy.contact.heading };

export default function ContactPage() {
  return (
    <Container narrow>
      <PageHeading title={copy.contact.heading} intro={copy.contact.body} />
      <ul className="mt-10 space-y-3 text-center text-xl">
        <li>
          <a href={`mailto:${site.contactEmail}`} className="link">
            {site.contactEmail}
          </a>
        </li>
        <li>
          <a href={site.instagramUrl} target="_blank" rel="noopener noreferrer" className="link">
            {site.instagramHandle}
          </a>
        </li>
      </ul>
      {/* The site's only footer line: the website has no footer on other pages. */}
      <p className="mt-16 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-line pt-6 text-[0.875rem] text-mute">
        <span>{copy.footer.rights}</span>
        <span aria-hidden="true">·</span>
        <Link href="/privacy" className="hover:text-ink">
          {copy.footer.privacy}
        </Link>
      </p>
    </Container>
  );
}
