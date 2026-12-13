import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { MemberPlaceForm } from "@/components/MemberPlaces";
import { sectionLook } from "@/components/places";
import { browseCities, sectionByKey } from "@/config/places";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { resolveCity } from "@/lib/places/logic";

export async function generateMetadata({
  params,
}: PageProps<"/app/places/[section]/new">) {
  const section = sectionByKey((await params).section);
  return {
    title: section
      ? copy.places.member.cta.heading(section.name)
      : "Add a place",
  };
}

/** Any member adds their own pick to Gaas, Baas or Kapas, with their photos. */
export default async function NewMemberPlace({
  params,
  searchParams,
}: PageProps<"/app/places/[section]/new">) {
  const section = sectionByKey((await params).section);
  if (!section) notFound();
  const sp = await searchParams;
  const viewer = await requireAppAccess();
  const t = copy.places;
  const f = t.member.form;
  const { city, canPick } = resolveCity(viewer.user.city, sp.city, viewer.isAdmin);
  const base = `/app/places/${section.key}`;
  const back = `${base}${canPick && city ? `?city=${city}` : ""}`;
  const look = sectionLook(section.key);

  return (
    <main>
      <AppHeader label={section.kicker} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-14">
        <Link
          href={back}
          className="inline-flex items-center gap-1 text-[0.875rem] text-mute hover:text-ink"
        >
          <span aria-hidden="true">‹</span> {section.name}
        </Link>

        <header className="mt-3 flex items-end justify-between gap-4 border-b border-line pb-5">
          <div className="min-w-0">
            <p className="ed-kicker text-tika">{t.member.cta.kicker}</p>
            <h1 className="mt-1.5 font-serif text-[2.125rem] leading-[1.05]">
              {f.heading(section.name)}
            </h1>
            {city && (
              <p className="mt-2 max-w-[34ch] text-[0.9375rem] text-mute">
                {f.intro(city)}
              </p>
            )}
          </div>
          {look.deva && (
            <span
              lang="ne"
              className="font-deva text-[3rem] leading-none text-tika opacity-70"
              aria-hidden="true"
            >
              {look.deva}
            </span>
          )}
        </header>

        <div className="mt-6">
          {city ? (
            <MemberPlaceForm
              section={section.key}
              city={city}
              categories={section.categories.map(({ key, label }) => ({
                key,
                label,
              }))}
            />
          ) : (
            <div className="ed-card p-6">
              <h2 className="font-serif text-[1.5rem] leading-tight">
                {t.pickCity.heading}
              </h2>
              <p className="mt-2 text-mute">{t.pickCity.body}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {browseCities.map((c) => (
                  <Link
                    key={c}
                    href={`${base}/new?city=${c}`}
                    className="btn btn-sm !rounded-full"
                  >
                    {c}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
