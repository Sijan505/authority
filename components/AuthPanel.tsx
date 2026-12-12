"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { LOGO_PATH } from "@/components/Decor";
import { copy } from "@/content/copy";

const t = copy.auth;

/** A quiet field: small spaced caps above, a single hairline below that turns gold on focus. */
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
    <div className="au-field">
      <label htmlFor={id} className="au-label">
        {label}
      </label>
      <div className="relative">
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
 * The app's front door for signed-out visitors: a username and a code, both given to the
 * member by the Authority team (Admin → Members). There is no public sign-up.
 */
export function AuthPanel() {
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
        // The session cookie is set: render the app again, now signed in.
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
      <div className="mx-auto flex min-h-full w-full max-w-[25rem] flex-col justify-center px-6 pt-[calc(env(safe-area-inset-top)+2.5rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        {/* Masthead */}
        <header className="text-center">
          <svg viewBox="0 0 48 48" className="inq-star mx-auto h-11 w-11 text-tika" fill="none" aria-hidden="true">
            <path d={LOGO_PATH} pathLength={1} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <p className="inq-next mt-5 text-[0.6875rem] tracking-[0.36em] text-mute uppercase" style={{ animationDelay: "150ms" }}>
            {t.kicker}
          </p>
          <h1 className="inq-next wordmark-gradient mt-3 font-serif text-[2.375rem] leading-none font-light tracking-[0.2em]" style={{ animationDelay: "250ms" }}>
            {copy.brand.wordmark}
          </h1>
          <p className="inq-next mt-3 font-serif text-[1.0625rem] text-mute italic" style={{ animationDelay: "350ms" }}>
            {copy.brand.tagline}
          </p>
        </header>

        <section className="au-card inq-next mt-12" style={{ animationDelay: "500ms" }}>
          {/* A gold seal with a keyhole, set into the top edge of the card. */}
          <span className="au-seal au-seal-top" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <path d="M12 4.5a3.6 3.6 0 0 0-1.9 6.66L8.9 19.5h6.2l-1.2-8.34A3.6 3.6 0 0 0 12 4.5Z" />
            </svg>
          </span>

          <h2 className="mt-5 text-center font-serif text-[1.75rem] leading-tight font-light">{t.heading}</h2>
          <p className="mx-auto mt-2 max-w-[17rem] text-center text-[0.9375rem] text-mute">{t.intro}</p>

          <form onSubmit={submit} className="mt-8 space-y-6" noValidate>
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
              <p role="alert" className="au-notice au-notice-error">
                {message}
              </p>
            )}
            <button type="submit" disabled={busy || !username.trim() || !code.trim()} className="au-primary">
              {busy ? t.working : t.signIn}
            </button>
          </form>

          <div className="au-or" aria-hidden="true">
            <span>✦</span>
          </div>
          <p className="text-center text-[0.875rem] text-mute">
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
