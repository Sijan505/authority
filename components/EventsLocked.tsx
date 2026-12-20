import Link from "next/link";
import { NextEventTeaser } from "@/components/NextEventTeaser";
import { copy } from "@/content/copy";

/** What members without a paid membership see in place of events: the next one, and the way to a ticket. */
export function EventsLocked() {
  const t = copy.events.locked;
  return (
    <div className="mx-auto max-w-xl space-y-5 px-5 pt-6 pb-12">
      <div>
        <p className="ed-kicker">{t.kicker}</p>
        <h1 className="mt-2 font-serif text-[1.875rem] leading-tight">{t.heading}</h1>
        <p className="mt-2 text-mute">{t.body}</p>
      </div>
      <NextEventTeaser cta={false} />
      <Link href="/dashboard/membership" className="btn w-full">
        {t.cta}
      </Link>
    </div>
  );
}
