import type { Metadata } from "next";
import { LOGO_PATH } from "@/components/Decor";
import { copy } from "@/content/copy";
import { peekToken } from "@/lib/password";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: copy.auth.reset.heading, robots: { index: false } };

/** Where the "reset your password" email leads: choose a new password, in the app's sign-in style. */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const valid = !!(await peekToken(token, "reset"));
  const t = copy.auth;

  return (
    <main className="au-screen fixed inset-0 z-50 overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-[25rem] flex-col justify-center px-6 pt-[calc(env(safe-area-inset-top)+2.5rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        <header className="text-center">
          <svg viewBox="0 0 48 48" className="inq-star mx-auto h-11 w-11 text-tika" fill="none" aria-hidden="true">
            <path d={LOGO_PATH} pathLength={1} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <p className="inq-next wordmark-gradient mt-5 font-serif text-[1.75rem] leading-none font-light tracking-[0.2em]" style={{ animationDelay: "200ms" }}>
            {copy.brand.wordmark}
          </p>
          <span className="au-rule inq-next" style={{ animationDelay: "350ms" }} aria-hidden="true" />
        </header>

        <section className="au-card inq-next mt-7" style={{ animationDelay: "450ms" }}>
          {valid ? (
            <ResetForm token={token} />
          ) : (
            <div className="text-center">
              <h1 className="font-serif text-[1.75rem] leading-tight font-light">{t.reset.invalid}</h1>
              <a href="/app" className="au-primary mt-8">
                {t.reset.again}
              </a>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
