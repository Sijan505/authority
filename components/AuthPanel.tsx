"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useId, useState } from "react";
import {
  requestPasswordReset,
  resendVerification,
  signUp,
} from "@/app/actions/account-auth";
import { SignInButton } from "@/components/AuthButtons";
import { LOGO_PATH } from "@/components/Decor";
import { copy } from "@/content/copy";
import type { ActionState } from "@/lib/validation";

const t = copy.auth;
type View = "signIn" | "join" | "forgot" | "inbox";

/** A quiet field: small spaced caps above, a single hairline below that turns gold on focus. */
export function AuthField({
  label,
  error,
  hint,
  type = "text",
  ...input
}: {
  label: string;
  error?: string;
  hint?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  return (
    <div className="au-field">
      <label htmlFor={id} className="au-label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && shown ? "text" : type}
          aria-invalid={!!error || undefined}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className="au-input"
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            className="au-show"
            aria-pressed={shown}
          >
            {shown ? t.hide : t.show}
          </button>
        )}
      </div>
      {(error || hint) && (
        <p
          id={`${id}-note`}
          className={`mt-1.5 text-[0.8125rem] ${error ? "text-error" : "text-mute"}`}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

function Notice({
  tone = "gold",
  children,
}: {
  tone?: "gold" | "error";
  children: React.ReactNode;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`au-notice ${tone === "error" ? "au-notice-error" : ""}`}
    >
      {children}
    </p>
  );
}

/**
 * The sign-in screen of the app: sign in, join, forgotten password, and Google. Until email is
 * set up (lib/email.ts), new accounts are ready at once and a forgotten password goes through us.
 */
export function AuthPanel({ emailReady }: { emailReady: boolean }) {
  const params = useSearchParams();
  const verified = params.get("verified");
  const [view, setView] = useState<View>("signIn");
  const [email, setEmail] = useState("");

  const go = (v: View) => setView(v);

  return (
    <main className="au-screen fixed inset-0 z-50 overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-[25rem] flex-col justify-center px-6 pt-[calc(env(safe-area-inset-top)+2.5rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        {/* Masthead */}
        <header className="text-center">
          <svg
            viewBox="0 0 48 48"
            className="inq-star mx-auto h-11 w-11 text-tika"
            fill="none"
            aria-hidden="true"
          >
            <path
              d={LOGO_PATH}
              pathLength={1}
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
          <p
            className="inq-next mt-5 text-[0.6875rem] tracking-[0.36em] text-mute uppercase"
            style={{ animationDelay: "150ms" }}
          >
            {t.kicker}
          </p>
          <h1
            className="inq-next wordmark-gradient mt-3 font-serif text-[2.375rem] leading-none font-light tracking-[0.2em]"
            style={{ animationDelay: "250ms" }}
          >
            {copy.brand.wordmark}
          </h1>
          <p
            className="inq-next mt-3 font-serif text-[1.0625rem] text-mute italic"
            style={{ animationDelay: "350ms" }}
          >
            {copy.brand.tagline}
          </p>
          <span
            className="au-rule inq-next"
            style={{ animationDelay: "450ms" }}
            aria-hidden="true"
          />
        </header>

        {verified === "1" && view === "signIn" && <Notice>{t.verified}</Notice>}
        {verified === "0" && view === "signIn" && (
          <Notice tone="error">{t.verifyFailed}</Notice>
        )}

        <section
          className="au-card inq-next mt-7"
          style={{ animationDelay: "500ms" }}
        >
          {(view === "signIn" || view === "join") && (
            <div
              role="tablist"
              aria-label={t.welcome}
              className="au-tabs"
              data-active={view}
            >
              {(["signIn", "join"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => go(v)}
                  className="au-tab"
                >
                  {t.tabs[v]}
                </button>
              ))}
              <span className="au-tab-bar" aria-hidden="true" />
            </div>
          )}

          {
            <div key={view} className="inq-step">
              {view === "signIn" && (
                <SignInForm
                  email={email}
                  setEmail={setEmail}
                  onForgot={() => go("forgot")}
                />
              )}
              {view === "join" && (
                <JoinForm
                  emailReady={emailReady}
                  email={email}
                  setEmail={setEmail}
                  onJoined={() => go("inbox")}
                />
              )}
              {view === "forgot" && (
                <ForgotForm
                  emailReady={emailReady}
                  email={email}
                  setEmail={setEmail}
                  onBack={() => go("signIn")}
                />
              )}
              {view === "inbox" && (
                <div className="py-2 text-center">
                  <span className="au-seal" aria-hidden="true">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-6 w-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7" />
                    </svg>
                  </span>
                  <h2 className="mt-5 font-serif text-[1.75rem] font-light">
                    {t.checkInbox.heading}
                  </h2>
                  <p className="mt-3 text-[0.9375rem] text-mute">
                    {t.checkInbox.body(email)}
                  </p>
                  <button
                    type="button"
                    onClick={() => go("signIn")}
                    className="au-link mt-7"
                  >
                    ← {t.checkInbox.back}
                  </button>
                </div>
              )}
            </div>
          }

          {(view === "signIn" || view === "join") && (
            <>
              <div className="au-or" aria-hidden="true">
                <span>{t.or}</span>
              </div>
              <SignInButton
                label={t.google}
                callbackUrl="/app"
                className="au-ghost"
              />
            </>
          )}
        </section>

        <Link
          href="/"
          className="au-link inq-next mx-auto mt-8"
          style={{ animationDelay: "650ms" }}
        >
          {t.website}
        </Link>
      </div>
    </main>
  );
}

function SignInForm({
  email,
  setEmail,
  onForgot,
}: {
  email: string;
  setEmail: (v: string) => void;
  onForgot: () => void;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendState, resend, resending] = useActionState(
    resendVerification,
    {} as ActionState,
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await signIn("password", {
        email,
        password,
        redirect: false,
      });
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

  const message = error
    ? ((t.errors[error as keyof typeof t.errors] as string | undefined) ??
      t.errors.default)
    : null;

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <AuthField
        label={t.email}
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <div>
        <AuthField
          label={t.password}
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="mt-2 text-right">
          <button
            type="button"
            onClick={onForgot}
            className="au-link text-[0.8125rem]"
          >
            {t.forgot}
          </button>
        </div>
      </div>
      {message && <Notice tone="error">{message}</Notice>}
      {error === "unverified" &&
        (resendState.ok ? (
          <Notice>{resendState.message}</Notice>
        ) : (
          <button
            type="button"
            disabled={resending}
            onClick={() => {
              const fd = new FormData();
              fd.set("email", email);
              resend(fd);
            }}
            className="au-link text-[0.875rem]"
          >
            {t.resend} →
          </button>
        ))}
      <button
        type="submit"
        disabled={busy || !email || !password}
        className="au-primary"
      >
        {busy ? t.working : t.signIn}
      </button>
    </form>
  );
}

function JoinForm({
  emailReady,
  email,
  setEmail,
  onJoined,
}: {
  emailReady: boolean;
  email: string;
  setEmail: (v: string) => void;
  onJoined: () => void;
}) {
  // Controlled, so a refused submit keeps what was typed (React resets uncontrolled fields after an action).
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();
  const [state, action, pending] = useActionState(
    async (prev: ActionState, fd: FormData) => {
      const res = await signUp(prev, fd);
      if (res.ok && !emailReady) {
        // No confirmation email to wait for: the account is ready, so sign straight in.
        const signedIn = await signIn("password", {
          email,
          password,
          redirect: false,
        });
        if (signedIn?.ok && !signedIn.error) router.refresh();
        else return { message: t.errors.default };
      } else if (res.ok) onJoined();
      return res;
    },
    {} as ActionState,
  );
  const err = state.errors ?? {};
  return (
    <form action={action} className="space-y-6" noValidate>
      <AuthField
        label={t.name}
        name="name"
        autoComplete="name"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={err.name}
      />
      <AuthField
        label={t.email}
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={err.email}
      />
      <AuthField
        label={t.password}
        type="password"
        name="password"
        autoComplete="new-password"
        required
        minLength={8}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        hint={t.passwordHint}
        error={err.password}
      />
      {state.message && !state.ok && (
        <Notice tone="error">{state.message}</Notice>
      )}
      <button type="submit" disabled={pending} className="au-primary">
        {pending ? t.working : t.join}
      </button>
      <p className="text-center text-[0.75rem] text-mute">
        <Link href="/privacy" className="underline-offset-4 hover:underline">
          {t.terms}
        </Link>
      </p>
    </form>
  );
}

function ForgotForm({
  emailReady,
  email,
  setEmail,
  onBack,
}: {
  emailReady: boolean;
  email: string;
  setEmail: (v: string) => void;
  onBack: () => void;
}) {
  const [state, action, pending] = useActionState(
    requestPasswordReset,
    {} as ActionState,
  );
  if (!emailReady) {
    return (
      <div>
        <h2 className="font-serif text-[1.75rem] leading-tight font-light">
          {t.forgotView.heading}
        </h2>
        <p className="mt-2 text-[0.9375rem] text-mute">{t.forgotView.byHand}</p>
        <Link href="/contact" className="au-primary mt-7">
          {t.forgotView.contact}
        </Link>
        <button type="button" onClick={onBack} className="au-link mt-7">
          ← {t.forgotView.back}
        </button>
      </div>
    );
  }
  return (
    <div>
      <h2 className="font-serif text-[1.75rem] leading-tight font-light">
        {t.forgotView.heading}
      </h2>
      <p className="mt-2 text-[0.9375rem] text-mute">{t.forgotView.body}</p>
      {state.ok ? (
        <div className="mt-6">
          <Notice>{t.forgotView.sent(state.message ?? email)}</Notice>
        </div>
      ) : (
        <form action={action} className="mt-7 space-y-6" noValidate>
          <AuthField
            label={t.email}
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={state.errors?.email}
          />
          {state.message && <Notice tone="error">{state.message}</Notice>}
          <button
            type="submit"
            disabled={pending || !email}
            className="au-primary"
          >
            {pending ? t.working : t.forgotView.send}
          </button>
        </form>
      )}
      <button type="button" onClick={onBack} className="au-link mt-7">
        ← {t.forgotView.back}
      </button>
    </div>
  );
}
