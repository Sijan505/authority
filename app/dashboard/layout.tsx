import Link from "next/link";
import { DashboardNav } from "@/components/DashboardNav";
import { copy } from "@/content/copy";
import { fieldConfig } from "@/content/fields";
import { requireOnboarded } from "@/lib/access";
import { listFields } from "@/lib/queries";

/** The member dashboard in the warm editorial theme (.editorial, app/globals.css): a fixed field sidebar beside the content. */
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const viewer = await requireOnboarded();
  const t = copy.dashboard;
  const e = copy.editorial;
  const member = viewer.plan === "PRO";
  const fields = (await listFields()).map((f) => ({ slug: f.slug, name: f.name, accent: fieldConfig(f.slug).accent, own: f.id === viewer.user.fieldId }));
  const links = [
    { href: "/dashboard/articles", label: t.myArticles },
    // Admin accounts have no membership to manage.
    ...(viewer.staff ? [] : [{ href: "/dashboard/membership", label: t.membership }]),
    // Members only.
    ...(member
      ? [
          { href: "/dashboard/discussion", label: t.discussion },
          { href: "/dashboard/directory", label: t.directory },
        ]
      : []),
  ];

  const footer = (
    <div className="ed-card p-4 text-[0.875rem]">
      <p className="text-mute">{e.statPlan}</p>
      <p className="mt-0.5 font-serif text-[1.125rem]">{viewer.staff ? e.planAdmin : member ? e.planMember : e.planContributor}</p>
      {viewer.staff ? null : member && viewer.daysLeft !== null ? (
        <p className="mt-1 text-mute">{e.planDaysLeft(viewer.daysLeft)}</p>
      ) : viewer.isAdmin ? (
        <p className="mt-1 text-mute">{e.planAdmin}</p>
      ) : (
        <Link href="/dashboard/membership" className="mt-2 inline-block text-tika hover:underline">
          {e.planUpgrade}
        </Link>
      )}
    </div>
  );

  return (
    <div className="editorial lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="border-b border-line bg-ivory lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)] lg:border-r lg:border-b-0">
        <DashboardNav fields={fields} links={links} labels={{ fields: e.fields, allFields: e.allFields, yourField: e.yourField, sections: e.sections }} footer={footer} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
