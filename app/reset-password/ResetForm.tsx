"use client";

import { useActionState, useState } from "react";
import { resetPassword } from "@/app/actions/account-auth";
import { AuthField } from "@/components/AuthPanel";
import { copy } from "@/content/copy";
import type { ActionState } from "@/lib/validation";

const t = copy.auth;

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, {} as ActionState);
  const err = state.errors ?? {};
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  if (state.ok) {
    return (
      <div className="text-center">
        <span className="au-seal" aria-hidden="true">
          ✓
        </span>
        <p className="mt-5 font-serif text-[1.375rem] leading-snug font-light">{t.reset.done}</p>
        <a href="/app" className="au-primary mt-8">
          {t.reset.signIn}
        </a>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-6" noValidate>
      <div>
        <h1 className="font-serif text-[1.75rem] leading-tight font-light">{t.reset.heading}</h1>
        <p className="mt-2 text-[0.9375rem] text-mute">{t.reset.body}</p>
      </div>
      <input type="hidden" name="token" value={token} />
      <AuthField label={t.newPassword} type="password" name="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} hint={t.passwordHint} error={err.password} />
      <AuthField label={t.confirm} type="password" name="confirm" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} error={err.confirm} />
      {state.message && (
        <p role="alert" className="au-notice au-notice-error">
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending} className="au-primary">
        {pending ? t.working : t.reset.save}
      </button>
    </form>
  );
}
