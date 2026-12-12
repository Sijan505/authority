"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { LOGO_PATH } from "@/components/Decor";
import { copy } from "@/content/copy";

const t = copy.auth;

/** Gold caps above, a single gold hairline below that glows on focus. */
function AuthField({
  label,
  type = "text",
  mono,
  ...input
}: { label: string; mono?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isSecret = type === "password";
  return (
    <div>
      <label htmlFor={id} className="au-label">
        {label}
      </label>
      <div className="relative mt-1">
        <input id={id} type={isSecret && shown ? "text" : type} className={`au-input ${mono ? "au-code" : ""}`} {...input} />
        {isSecret && (
          <button type="button" onClick={() => setShown((s) => !s)} className="au-show" aria-pressed={shown}>
            {shown ? t.hide : t.show}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * The sign-in screen, in the app and at /signin: a username and a code, both given to the
 * member by the Authority team (Admin → Members). There is no public sign-up.
 * Without callbackUrl (the app) the page re-renders signed in; with one, it goes there.
 */
export function AuthPanel({ callbackUrl }: { callbackUrl?: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await signIn("member-code", { username, code, redirect: false });
      if (res?.ok && !res.error) {
        // The session cookie is set: show the page again, now signed in.
        if (callbackUrl) router.replace(callbackUrl);
        router.refresh();
        return;
      }
      setError(res?.error ?? "default");
    } catch {
      setError("default");
    }
    setBusy(false);
  };

  const message = error ? ((t.errors[error as keyof typeof t.errors] as string | undefined) ?? t.errors.default) : null;

  return (
    <main className="au-screen fixed inset-0 z-50 overflow-y-auto">
      <div className="au-frame" aria-hidden="true" />
      <div className="relative mx-auto flex min-h-full w-full max-w-[25rem] flex-col justify-center px-7 pt-[calc(env(safe-area-inset-top)+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
        {/* Masthead */}
        <header className="text-center">
          <svg viewBox="0 0 48 48" className="inq-star au-star mx-auto h-12 w-12" fill="none" aria-hidden="true">
            <path d={LOGO_PATH} pathLength={1} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <p className="au-kicker inq-next mt-6" style={{ animationDelay: "150ms" }}>
            {t.kicker}
          </p>
          <h1 className="au-wordmark inq-next mt-3 text-[2.5rem] leading-none" style={{ animationDelay: "250ms" }}>
            {copy.brand.wordmark}
          </h1>
          <p className="au-tagline inq-next mt-3 text-[1.0625rem]" style={{ animationDelay: "350ms" }}>
            {copy.brand.tagline}
          </p>
          <div className="au-divider inq-next mx-auto mt-6 w-40" style={{ animationDelay: "420ms" }} aria-hidden="true">
            ✦
          </div>
        </header>

        <section className="au-card inq-next mt-12" style={{ animationDelay: "500ms" }}>
          {/* A gold seal with a keyhole, set into the top edge of the card. */}
          <span className="au-seal" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <path d="M12 4.5a3.6 3.6 0 0 0-1.9 6.66L8.9 19.5h6.2l-1.2-8.34A3.6 3.6 0 0 0 12 4.5Z" />
            </svg>
          </span>

          <h2 className="au-heading mt-3 text-center">{t.heading}</h2>
          <p className="au-intro mx-auto mt-2 max-w-[17rem] text-center">{t.intro}</p>

          <form onSubmit={submit} className="mt-8 space-y-7" noValidate>
            <AuthField
              label={t.username}
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <AuthField
              label={t.code}
              type="password"
              name="code"
              mono
              autoComplete="current-password"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            {message && (
              <p role="alert" className="au-notice-error">
                {message}
              </p>
            )}
            <button type="submit" disabled={busy || !username.trim() || !code.trim()} className="au-primary">
              {busy ? t.working : t.signIn}
            </button>
          </form>

          <p className="au-footnote mt-7 text-center">
            {t.lost}{" "}
            <Link href="/contact" className="au-link">
              {t.contact}
            </Link>
          </p>
        </section>

        <Link href="/" className="au-link inq-next mx-auto mt-8" style={{ animationDelay: "650ms" }}>
          {t.website}
        </Link>
      </div>
    </main>
  );
}
