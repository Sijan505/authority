import type { Metadata } from "next";
import { AdminNav } from "@/components/AdminNav";
import { copy } from "@/content/copy";
import { requireAdmin } from "@/lib/access";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  const n = copy.admin.nav;
  const links: [string, string][] = [
    ["/admin", n.dashboard],
    ["/admin/inquiries", n.inquiries],
    ["/admin/requests", n.requests],
    ["/admin/payments", n.payments],
    ["/admin/revenue", n.revenue],
    ["/admin/shareholders", n.shareholders],
    ["/admin/articles", n.articles],
    ["/admin/offers", n.offers],
    ["/admin/members", n.members],
    ["/admin/places", n.places],
    ["/admin/moderation", n.moderation],
  ];
  return (
    <div className="admin-shell">
      <div className="admin-bar sticky top-16 z-40">
        {/* One row; on phones it scrolls sideways instead of wrapping into a cramped block. */}
        <AdminNav links={links} label="Admin" />
      </div>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>
    </div>
  );
}
