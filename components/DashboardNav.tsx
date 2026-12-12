"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { cssVars } from "@/lib/css-vars";

export type NavField = { slug: string; name: string; accent: string; own: boolean };
export type NavLink = { href: string; label: string };
type Labels = { fields: string; allFields: string; yourField: string; sections: string };

/**
 * The member dashboard's left sidebar: every field (with its tag colour) and the account
 * screens. Fixed beside the content on wide screens; a scrolling strip on phones.
 */
export function DashboardNav(props: { fields: NavField[]; links: NavLink[]; labels: Labels; footer: React.ReactNode }) {
  return (
    <Suspense fallback={<Nav {...props} pathname="" field={null} />}>
      <ActiveNav {...props} />
    </Suspense>
  );
}

function ActiveNav(props: { fields: NavField[]; links: NavLink[]; labels: Labels; footer: React.ReactNode }) {
  const pathname = usePathname();
  const field = useSearchParams().get("field");
  return <Nav {...props} pathname={pathname} field={field} />;
}

function Nav({ fields, links, labels, footer, pathname, field }: { fields: NavField[]; links: NavLink[]; labels: Labels; footer: React.ReactNode; pathname: string; field: string | null }) {
  const onHome = pathname === "/dashboard";
  const current = (active: boolean) => (active ? ("page" as const) : undefined);

  return (
    <nav aria-label="Member" className="flex gap-6 overflow-x-auto px-4 py-3 [scrollbar-width:none] lg:h-full lg:flex-col lg:gap-8 lg:overflow-y-auto lg:px-4 lg:py-8">
      <div className="shrink-0">
        <p className="mb-2 hidden px-3 text-[0.75rem] text-mute lg:block">{labels.fields}</p>
        <ul className="flex gap-1 lg:flex-col">
          <li>
            <Link href="/dashboard" className="ed-nav-link" aria-current={current(onHome && !field)}>
              <span className="ed-dot" style={cssVars({ "--tag": "var(--color-mute)" })} aria-hidden="true" />
              {labels.allFields}
            </Link>
          </li>
          {fields.map((f) => (
            <li key={f.slug}>
              <Link href={`/dashboard?field=${f.slug}`} className="ed-nav-link" aria-current={current(onHome && field === f.slug)}>
                <span className="ed-dot" style={cssVars({ "--tag": f.accent })} aria-hidden="true" />
                <span>{f.name}</span>
                {f.own && <span className="ml-auto hidden pl-2 text-[0.6875rem] font-normal text-mute lg:inline">{labels.yourField}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="shrink-0 border-l border-line pl-4 lg:border-t lg:border-l-0 lg:pt-6 lg:pl-0">
        <p className="mb-2 hidden px-3 text-[0.75rem] text-mute lg:block">{labels.sections}</p>
        <ul className="flex gap-1 lg:flex-col">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="ed-nav-link" aria-current={current(pathname === l.href || pathname.startsWith(`${l.href}/`))}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="hidden lg:mt-auto lg:block">{footer}</div>
    </nav>
  );
}
