import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { copy } from "@/content/copy";

/** Shown in the app to anyone who can open it but isn't in The Exchange (no field yet, or no membership). */
export function ExchangeLocked() {
  const t = copy.exchange;
  return (
    <main>
      <AppHeader label={t.name} title={t.name} />
      <div className="mx-auto max-w-xl px-5 pt-8 pb-10">
        <div className="ed-card p-6 text-center">
          <p className="mx-auto max-w-xs text-mute">{t.guestIntro}</p>
          <Link href="/dashboard/membership" className="btn mt-5 w-full !rounded-full">
            {copy.app.join.cta}
          </Link>
        </div>
      </div>
    </main>
  );
}
