import Link from "next/link";
import { SignInButton } from "@/components/AuthButtons";
import { copy } from "@/content/copy";

/** For an admin on a members-only screen: admins are never members, so no "Become a member". */
export function AdminLocked() {
  return (
    <Link href="/admin" className="btn-alt btn w-full !rounded-full">
      {copy.app.adminPanel}
    </Link>
  );
}

/** Shown on the members-only social screens to anyone who isn't an active member. */
export function MembersLocked({ signedIn, admin = false, callbackUrl }: { signedIn: boolean; admin?: boolean; callbackUrl: string }) {
  return (
    <div className="mx-auto max-w-xl px-5 pt-8 pb-10">
      <div className="ed-card p-6 text-center">
        {admin ? (
          <>
            <p className="mx-auto max-w-xs text-mute">{copy.app.adminLocked}</p>
            <div className="mt-5">
              <AdminLocked />
            </div>
          </>
        ) : (
          <>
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
          </>
        )}
      </div>
    </div>
  );
}
