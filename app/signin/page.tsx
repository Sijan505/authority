import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthPanel } from "@/components/AuthPanel";
import { copy } from "@/content/copy";
import { getViewer } from "@/lib/access";

export const metadata: Metadata = { title: copy.nav.signIn, robots: { index: false } };

/** The same username-and-code sign-in as the app, for links from the website and other pages. */
export default async function SignInPage({ searchParams }: PageProps<"/signin">) {
  const sp = await searchParams;
  // Only allow relative callback URLs.
  const raw = typeof sp.callbackUrl === "string" ? sp.callbackUrl : "/app";
  const callbackUrl = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/app";
  const viewer = await getViewer();
  if (viewer && !viewer.suspended) redirect(callbackUrl);
  return (
    <Suspense>
      <AuthPanel callbackUrl={callbackUrl} />
    </Suspense>
  );
}
