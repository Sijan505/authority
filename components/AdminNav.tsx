"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The admin section links, with the current page marked. Presentation only: the links are the layout's. */
export function AdminNav({ links, label }: { links: [href: string, label: string][]; label: string }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Admin" className="admin-nav mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6">
      <span className="admin-nav-badge mr-3 shrink-0">{label}</span>
      {links.map(([href, text]) => (
        <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className="admin-nav-link shrink-0">
          {text}
        </Link>
      ))}
    </nav>
  );
}
