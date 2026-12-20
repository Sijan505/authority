import Link from "next/link";
import { Suspense } from "react";
import { SignOutButton } from "@/components/AuthButtons";
import { AuthPanel } from "@/components/AuthPanel";
import { NextEventTeaser } from "@/components/NextEventTeaser";
import { Star } from "@/components/Decor";
import { copy } from "@/content/copy";
import type { Viewer } from "@/lib/access";
import { proStatus } from "@/lib/membership";

/**
 * What the installed app shows instead of its screens until an admin has verified the
 * account's membership payment. It covers the tab bar, so there is nowhere else to go.
 */
export async function AppGate({ viewer }: { viewer: Viewer | null }) {
  // Signed out: sign in with the username and code from the Authority team.
  if (!viewer) {
    return (
      <Suspense>
        <AuthPanel />
      </Suspense>
    );
  }
  const t = copy.app.gate;
  const pro =
    viewer && viewer.onboarded && !viewer.suspended
      ? await proStatus(viewer.user.id, false)
      : null;

  let heading = t.signedOutHeading;
  let body = t.signedOutBody;
  let action: React.ReactNode = null;

  if (viewer?.suspended) {
    heading = t.kicker;
    body = t.suspended;
    action = null;
  } else if (viewer && !viewer.onboarded) {
    heading = t.onboardingHeading;
    body = t.onboardingBody;
    action = (
      <Link href="/onboarding" className="btn w-full">
        {t.onboardingCta}
      </Link>
    );
  } else if (viewer && pro) {
    const state = pro.state === "active" ? "none" : pro.state;
    heading = {
      pending: t.pendingHeading,
      rejected: t.rejectedHeading,
      expired: t.expiredHeading,
      none: t.noneHeading,
    }[state];
    body = {
      pending: t.pendingBody,
      rejected: t.rejectedBody,
      expired: t.expiredBody,
      none: t.noneBody,
    }[state];
    action =
      state === "pending" ? (
        <Link href="/app" className="btn w-full">
          {t.checkAgain}
        </Link>
      ) : (
        <Link href="/dashboard/membership" className="btn w-full">
          {state === "expired" ? t.renewCta : t.memberCta}
        </Link>
      );
  }

  return (
    <main className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-ivory px-6 py-12 text-center">
      <div className="w-full max-w-sm">
        <Star className="mx-auto h-10 w-10 text-tika" />
        <p className="mt-6 text-xs tracking-[0.32em] text-mute uppercase">
          {t.kicker}
        </p>
        <h1 className="mt-3 font-serif text-[2rem] leading-tight font-light">
          {heading}
        </h1>
        <p className="mt-4 text-mute">{body}</p>
        {pro?.state === "rejected" && pro.note && (
          <p className="mt-3 text-sm">
            <strong>{copy.join.note}:</strong> {pro.note}
          </p>
        )}
        {pro && pro.state !== "pending" && <NextEventTeaser cta={false} className="mt-6" />}
        <div className="mt-8 flex flex-col gap-3">
          {action}
          <Link href="/" className="btn btn-alt w-full">
            {t.website}
          </Link>
          {viewer && (
            <SignOutButton className="btn-ghost mx-auto" callbackUrl="/app" />
          )}
        </div>
      </div>
    </main>
  );
}
