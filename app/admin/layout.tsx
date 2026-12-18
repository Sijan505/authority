import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav, type AdminGroup } from "@/components/AdminNav";
import { AdminToaster } from "@/components/AdminToaster";
import { SignOutButton } from "@/components/AuthButtons";
import { Avatar } from "@/components/Avatar";
import { copy } from "@/content/copy";
import { requireAdmin } from "@/lib/access";
import { adminThemeScript } from "@/lib/admin-theme";
import { photoUrl } from "@/lib/photo";
import "./admin-dark.css";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const viewer = await requireAdmin();
  const n = copy.admin.nav;
  // The same pages as before, grouped for the sidebar.
  const groups: AdminGroup[] = [
    { title: "Overview", links: [{ href: "/admin", label: n.dashboard, icon: "dashboard" }] },
    {
      title: "People",
      links: [
        { href: "/admin/inquiries", label: n.inquiries, icon: "inquiries" },
        { href: "/admin/requests", label: n.requests, icon: "requests" },
        { href: "/admin/members", label: n.members, icon: "members" },
      ],
    },
    {
      title: "Money",
      links: [
        { href: "/admin/payments", label: n.payments, icon: "payments" },
        { href: "/admin/revenue", label: n.revenue, icon: "revenue" },
        { href: "/admin/shareholders", label: n.shareholders, icon: "shareholders" },
      ],
    },
    {
      title: "Content",
      links: [
        { href: "/admin/articles", label: n.articles, icon: "articles" },
        { href: "/admin/offers", label: n.offers, icon: "offers" },
        { href: "/admin/events", label: n.events, icon: "events" },
        { href: "/admin/brand-collabs", label: "Brand collabs", icon: "collabs" },
        { href: "/admin/places", label: n.places, icon: "places" },
        { href: "/admin/assistant", label: n.assistant, icon: "assistant" },
        { href: "/admin/exchange", label: copy.exchange.name, icon: "exchange" },
        { href: "/admin/moderation", label: n.moderation, icon: "moderation" },
        { href: "/admin/problems", label: "Problems", icon: "problems" },
        { href: "/admin/notifications", label: "Notifications", icon: "notifications" },
        { href: "/admin/backup", label: "Backup", icon: "backup" },
      ],
    },
  ];

  const footer = (
    <div className="flex items-center gap-2.5">
      <Avatar name={viewer.user.name} image={photoUrl(viewer.user)} size={32} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.8125rem] font-medium">{viewer.user.name ?? viewer.user.email}</p>
        <div className="flex gap-3 text-[0.75rem] text-mute">
          <Link href="/" className="hover:text-ink">
            Website
          </Link>
          <SignOutButton className="hover:text-ink" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="admin-shell">
      <script dangerouslySetInnerHTML={{ __html: adminThemeScript }} />
      <AdminNav groups={groups} footer={footer} />
      <AdminToaster />
      <div className="lg:pl-60">
        <main className="admin-main mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
