import Link from "next/link";
import { SignInButton } from "@/components/AuthButtons";
import { copy } from "@/content/copy";

/** Shown on the members-only social screens to anyone who isn't an active member. */
export function MembersLocked({ signedIn, callbackUrl }: { signedIn: boolean; callbackUrl: string }) {
  return (
    <div className="mx-auto max-w-xl px-5 pt-8 pb-10">
      <div className="ed-card p-6 text-center">
        <p className="mx-auto max-w-xs text-mute">{copy.social.locked}</p>
        <div className="mt-5">
          {signedIn ? (
            <Link href="/dashboard/membership" className="btn w-full !rounded-full">
              {copy.app.join.cta}
            </Link>
          ) : (
            <SignInButton label={copy.app.guest.signIn} callbackUrl={callbackUrl} className="btn w-full !rounded-full" />
          )}
        </div>
      </div>
    </div>
  );
}
