"use client";

import { useActionState, useState, useTransition } from "react";
import { adminCreateLogin, adminRemoveLogin, adminSetLogin, type LoginState } from "@/app/actions/admin-logins";
import { FieldError, FormMessage, PendingButton, SubmitButton, useResultToast } from "@/components/forms";
import type { ActionState } from "@/lib/validation";

// Admin → Members: the username and code members sign in to the app with.

type Login = NonNullable<LoginState["login"]>;

/** Like useActionState, but keeps what was typed when the server refuses it; clears the form on success. */
function useLoginAction(fn: (prev: LoginState, data: FormData) => Promise<LoginState>) {
  const [state, action, pending] = useActionState(fn, {} as LoginState);
  useResultToast(state);
  const [, startTransition] = useTransition();
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    startTransition(async () => {
      action(new FormData(form));
    });
  };
  return [state, onSubmit, pending] as const;
}

/** What to send the member: where to open the app and how to sign in. */
function loginMessage(l: Login, site: string) {
  return `Welcome to Authority${l.name ? `, ${l.name.split(" ")[0]}` : ""}.\n\nOpen the app: ${site}/app\nUsername: ${l.username}\nCode: ${l.code}\n\nPlease keep your code private.`;
}

/** The new login, shown once: the code can't be looked up again later. */
export function LoginCard({ login }: { login: Login }) {
  const [copied, setCopied] = useState(false);
  const site = typeof window === "undefined" ? "" : window.location.origin;
  const text = loginMessage(login, site);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="mt-5 border border-gold bg-paper p-5" role="status">
      <p className="text-[0.6875rem] tracking-[0.24em] text-gold-dark uppercase">App login{login.name ? ` · ${login.name}` : ""}</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] items-baseline gap-x-5 gap-y-2">
        <dt className="text-sm text-mute">Username</dt>
        <dd className="font-mono text-lg text-brown">{login.username}</dd>
        <dt className="text-sm text-mute">Code</dt>
        <dd className="font-mono text-2xl tracking-[0.12em] text-brown">{login.code}</dd>
      </dl>
      {login.emailedTo ? (
        <p className="mt-3 text-sm text-brown">✓ Welcome email sent to {login.emailedTo}.</p>
      ) : login.emailFailed ? (
        <p className="mt-3 text-sm text-error">The welcome email could not be sent. Copy the message below and send it another way.</p>
      ) : null}
      <p className="mt-3 text-sm text-mute">
        {login.emailedTo ? "The code is shown only this once" : "Send these to the member now. The code is shown only this once"}; if it gets lost, set a new one.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={copy} className="btn btn-sm">
          {copied ? "Copied ✓" : "Copy message"}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-alt">
          Send on WhatsApp
        </a>
      </div>
    </div>
  );
}

const usernameHint = "Letters, numbers, dots, dashes or underscores, e.g. sita.rai";
const emailHint = "We'll email the username and code with a welcome note.";

/** Optional email, with a box to send the welcome email to it. */
function EmailField({ id, error, defaultValue, label }: { id: string; error?: string; defaultValue?: string; label: string }) {
  return (
    <label className="block">
      <span className="text-sm text-mute">{label}</span>
      <input name="email" type="email" defaultValue={defaultValue} maxLength={200} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" className="input mt-1" />
      {error ? <FieldError id={id} message={error} /> : <p className="mt-1 text-xs text-mute">{emailHint}</p>}
    </label>
  );
}

function SendEmailBox() {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name="sendEmail" defaultChecked />
      Email the login to the member
    </label>
  );
}

const codeHint = "Leave blank and we'll make a code like K7QM-4TXP, or type your own (6+ letters or numbers).";

/** Admin → Members: a new member who signs in to the app with a username and code. */
export function CreateLoginForm() {
  const [state, onSubmit, pending] = useLoginAction(adminCreateLogin);
  const e = state.errors ?? {};
  return (
    <div>
      {/* A new key after each login made: the form starts empty again. A refused submit keeps what was typed. */}
      <form key={state.login?.userId ?? "new"} onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <label className="block">
          <span className="text-sm text-mute">Member&apos;s name</span>
          <input name="name" maxLength={120} required autoComplete="off" className="input mt-1" />
          <FieldError id="e-login-name" message={e.name} />
        </label>
        <label className="block">
          <span className="text-sm text-mute">Username</span>
          <input name="username" maxLength={30} required autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" className="input mt-1" />
          {e.username ? <FieldError id="e-login-username" message={e.username} /> : <p className="mt-1 text-xs text-mute">{usernameHint}</p>}
        </label>
        <label className="block">
          <span className="text-sm text-mute">Code (optional)</span>
          <input name="code" maxLength={40} autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" className="input mt-1 font-mono" />
          {e.code ? <FieldError id="e-login-code" message={e.code} /> : <p className="mt-1 text-xs text-mute">{codeHint}</p>}
        </label>
        <EmailField id="e-login-email" error={e.email} label="Email (optional)" />
        <div className="sm:col-span-2 space-y-3">
          <SendEmailBox />
          <PendingButton pending={pending} pendingLabel="Creating…" className="btn btn-sm">
            Create login
          </PendingButton>
          {!state.ok && <FormMessage state={state} />}
        </div>
      </form>
      {state.login && <LoginCard login={state.login} />}
    </div>
  );
}

/** One member's page: give them a login, change the username, or issue a new code. */
export function MemberLoginForm({ userId, username, email }: { userId: string; username: string | null; email?: string | null }) {
  const [state, onSubmit, pending] = useLoginAction(adminSetLogin);
  const e = state.errors ?? {};
  const current = username; // the page reloads with the saved username after each change
  return (
    <div className="space-y-5">
      <p className="text-sm">
        {current ? (
          <>
            Signs in to the app as <b className="font-mono text-brown">{current}</b>.
          </>
        ) : (
          "No app login yet. Create one so this member can open the app."
        )}
      </p>
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <input type="hidden" name="userId" value={userId} />
        <label className="block">
          <span className="text-sm text-mute">Username</span>
          <input name="username" defaultValue={current ?? ""} key={current ?? ""} maxLength={30} required autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" className="input mt-1" />
          {e.username ? <FieldError id="e-set-username" message={e.username} /> : <p className="mt-1 text-xs text-mute">{usernameHint}</p>}
        </label>
        <label className="block">
          <span className="text-sm text-mute">New code (optional)</span>
          <input name="code" maxLength={40} autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" className="input mt-1 font-mono" />
          {e.code ? <FieldError id="e-set-code" message={e.code} /> : <p className="mt-1 text-xs text-mute">{codeHint}</p>}
        </label>
        <EmailField id="e-set-email" error={e.email} defaultValue={email ?? ""} label="Email" />
        <div className="sm:col-span-2 space-y-3">
          <SendEmailBox />
          <PendingButton pending={pending} pendingLabel="Saving…" className="btn btn-sm">
            {current ? "Save and set a new code" : "Create login"}
          </PendingButton>
          {!state.ok && <FormMessage state={state} />}
          {state.ok && state.message && <p className="mt-3 text-brown">{state.message}</p>}
        </div>
      </form>
      {state.login && <LoginCard login={state.login} />}
      {current && <RemoveLoginButton userId={userId} />}
    </div>
  );
}

function RemoveLoginButton({ userId }: { userId: string }) {
  const [state, action] = useActionState(adminRemoveLogin, {} as ActionState);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm("Remove this member's app login? Their username and code stop working.")) ev.preventDefault();
      }}
    >
      <input type="hidden" name="userId" value={userId} />
      <SubmitButton className="btn btn-sm btn-alt">Remove app login</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
