"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdminActivityBell } from "@/components/AdminActivity";
import { AdminThemeToggle } from "@/components/AdminThemeToggle";

export type AdminLink = { href: string; label: string; icon: keyof typeof ICONS };
export type AdminGroup = { title: string; links: AdminLink[] };

// Line icons, 24px grid.
const ICONS = {
  dashboard: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  inquiries: "M4 5h16v11H8l-4 4zM8 9h8M8 12h5",
  requests: "M12 3l2.4 5.6L20 9.3l-4.3 3.9 1.2 5.8L12 16.1 7.1 19l1.2-5.8L4 9.3l5.6-.7z",
  members: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 7M22 21a7 7 0 0 0-4-6.3",
  payments: "M3 6h18v12H3zM3 10h18M7 15h4",
  revenue: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  shareholders: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v9l6.4 6.4",
  articles: "M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h8",
  offers: "M3 12V4h8l10 10-8 8zM7.5 8.5h.01",
  events: "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4.5M15.5 4v4.5M8 14h2.5M13.5 14H16M8 17h2.5",
  collabs: "M4 8h16v11H4zM9 8V5.5h6V8M4 13h16",
  places: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  moderation: "M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6zM9 12l2 2 4-4",
  problems: "M12 4l9 16H3zM12 10v4M12 17h.01",
  notifications: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0",
  exchange: "M7 7.5h11l-3-3M17 16.5H6l3 3",
  backup: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6",
  assistant: "M4 5h16v11H9l-5 4zM8 10.5h.01M12 10.5h.01M16 10.5h.01",
} as const;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/**
 * The admin navigation, with the current page marked. Presentation only: the links are the layout's.
 * A fixed sidebar on wide screens; a sideways-scrolling strip on phones and tablets.
 */
export function AdminNav({ groups, footer }: { groups: AdminGroup[]; footer: React.ReactNode }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));
  const all = groups.flatMap((g) => g.links);

  return (
    <>
      <aside className="admin-side hidden lg:flex">
        <div className="flex items-start justify-between pr-2">
          <Link href="/admin" className="flex items-center gap-2.5 px-3 pt-5 pb-6">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-b from-[#f6e1ab] to-[#b98a3b] text-[0.8125rem] font-semibold text-[#3b1a12]">A</span>
            <span className="leading-tight">
              <span className="wordmark-gradient block font-serif text-[1rem] tracking-[0.24em]">AUTHORITY</span>
              <span className="block text-[0.6875rem] text-mute">Admin console</span>
            </span>
          </Link>
          <div className="flex pt-4">
            <AdminThemeToggle />
            <AdminActivityBell />
          </div>
        </div>
        <nav aria-label="Admin" className="flex-1 space-y-5 overflow-y-auto px-2 pb-4">
          {groups.map((g) => (
            <div key={g.title}>
              <p className="admin-side-title">{g.title}</p>
              <ul className="mt-1 space-y-0.5">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} aria-current={isActive(l.href) ? "page" : undefined} className="admin-side-link">
                      <Icon name={l.icon} />
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-line p-3">{footer}</div>
      </aside>

      <div className="admin-bar sticky top-16 z-40 flex items-center lg:hidden">
        <nav aria-label="Admin" className="admin-nav flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-4 py-2">
          <span className="admin-nav-badge mr-2 shrink-0">Admin</span>
          {all.map((l) => (
            <Link key={l.href} href={l.href} aria-current={isActive(l.href) ? "page" : undefined} className="admin-nav-link shrink-0 gap-1.5">
              <Icon name={l.icon} />
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 border-l border-line px-2">
          <AdminThemeToggle />
          <AdminActivityBell align="right" />
        </div>
      </div>
    </>
  );
}
