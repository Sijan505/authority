import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { PlaceSubmitForm } from "@/components/PlaceSubmit";
import { sectionByKey } from "@/config/places";
import { placeText } from "@/content/place-submissions";
import { requireAppAccess } from "@/lib/access";

export async function generateMetadata({ params }: PageProps<"/app/places/[section]/new">) {
  const section = sectionByKey((await params).section);
  return { title: section ? placeText.form.heading(section.name) : "Add a place" };
}

/** Any member adds a place to Gaas, Baas or Kapas; it shows once an admin approves it. */
export default async function NewPlace({ params }: PageProps<"/app/places/[section]/new">) {
  const section = sectionByKey((await params).section);
  if (!section) notFound();
  const viewer = await requireAppAccess();
  const f = placeText.form;

  return (
    <main>
      <AppHeader label={section.kicker} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-14">
        <Link href={`/app/places/${section.key}`} className="inline-flex items-center gap-1 text-[0.875rem] text-mute hover:text-ink">
          <span aria-hidden="true">‹</span> {section.name}
        </Link>
        <header className="mt-3 border-b border-line pb-5">
          <h1 className="font-serif text-[2.125rem] leading-[1.05]">{f.heading(section.name)}</h1>
          <p className="mt-2 text-[0.9375rem] text-mute">{f.intro}</p>
        </header>
        <div className="mt-6">
          <PlaceSubmitForm section={section.key} userId={viewer.user.id} categories={section.categories.map(({ key, label }) => ({ key, label }))} />
        </div>
      </div>
    </main>
  );
}
