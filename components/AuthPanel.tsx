"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { LOGO_PATH } from "@/components/Decor";
import { copy } from "@/content/copy";
import { cinzel, cormorant } from "@/lib/auth-fonts";

const t = copy.auth;

/** A framed field: carved-capital label above, a thin gold frame that glows when active. */
function AuthField({
  label,
  type = "text",
  code,
  ...input
}: { label: string; code?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isSecret = type === "password";
  return (
    <div>
      <label htmlFor={id} className="au-label">
        {label}
      </label>
      <div className="au-box">
        <input id={id} type={isSecret && shown ? "text" : type} className={`au-input ${code ? "au-code" : ""}`} {...input} />
        {isSecret && (
          <button type="button" onClick={() => setShown((s) => !s)} className="au-show" aria-pressed={shown}>
            {shown ? t.hide : t.show}
          </button>
        )}
      </div>
    </div>
  );
}

/** A gold rule with a small ornament in the middle. */
function Ornament({ children = "❖", className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <div className={`au-ornament ${className}`} aria-hidden="true">
      {children}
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
    <main className={`au-screen ${cinzel.variable} ${cormorant.variable} fixed inset-0 z-50 overflow-y-auto`}>
      <div className="au-lattice" aria-hidden="true" />
      <div className="relative mx-auto flex min-h-full w-full max-w-[24rem] flex-col justify-center px-7 pt-[calc(env(safe-area-inset-top)+2.75rem)] pb-[calc(env(safe-area-inset-bottom)+2.25rem)]">
        <header className="text-center">
          {/* The star in a gold medallion, between two gold rules. */}
          <Ornament className="inq-next">
            <span className="au-medallion">
              <svg viewBox="0 0 48 48" className="inq-star h-7 w-7" fill="none" aria-hidden="true">
                <path d={LOGO_PATH} pathLength={1} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              </svg>
            </span>
          </Ornament>
          <p className="au-kicker inq-next mt-7" style={{ animationDelay: "150ms" }}>
            {t.kicker}
          </p>
          <h1 className="au-wordmark inq-next mt-2" style={{ animationDelay: "250ms" }}>
            {copy.brand.wordmark}
          </h1>
          <p className="au-tagline inq-next mt-1" style={{ animationDelay: "350ms" }}>
            {copy.brand.tagline}
          </p>
        </header>

        <section className="inq-next mt-10" style={{ animationDelay: "480ms" }}>
          <h2 className="au-heading text-center">{t.heading}</h2>
          <p className="au-intro mx-auto mt-1 max-w-[18rem] text-center">{t.intro}</p>

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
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
              code
              autoComplete="current-password"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            {message && (
              <p role="alert" className="au-error">
                {message}
              </p>
            )}
            <button type="submit" disabled={busy || !username.trim() || !code.trim()} className="au-primary">
              {busy ? t.working : t.signIn}
            </button>
          </form>

          <Ornament className="mt-9" />
          <p className="au-footnote mt-4 text-center">
            {t.lost}{" "}
            <Link href="/contact" className="au-link">
              {t.contact}
            </Link>
          </p>
        </section>

        <Link href="/" className="au-link au-back inq-next mx-auto mt-7" style={{ animationDelay: "650ms" }}>
          ← {t.website}
        </Link>
      </div>
    </main>
  );
}
