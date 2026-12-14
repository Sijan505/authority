"use client";

import { useActionState, useState } from "react";
import { useOffline } from "next/offline";
import { submitProblem } from "@/app/actions/problems";
import { FieldError } from "@/components/forms";
import { copy } from "@/content/copy";
import type { ActionState } from "@/lib/validation";

const t = copy.problems;

/**
 * Report a problem. Offline, the send waits: Next.js retries the server action once the
 * connection is back (experimental.useOffline), and the form says so meanwhile.
 */
export function ProblemForm({ from }: { from: string }) {
  const [state, action, pending] = useActionState(submitProblem, {} as ActionState);
  const offline = useOffline();
  const [round, setRound] = useState(0);
  const e = state.errors ?? {};

  if (state.ok && round === 0) {
    return (
      <div className="ed-card p-5 text-center" role="status">
        <p className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-gold-pale text-tika">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </p>
        <p className="mt-3 text-[1rem]">{state.message}</p>
        <button type="button" onClick={() => setRound(1)} className="mt-4 text-[0.875rem] text-tika underline underline-offset-4">
          {t.another}
        </button>
      </div>
    );
  }

  return (
    <form key={round} action={action} className="ed-card space-y-4 p-5" noValidate>
      <input type="hidden" name="page" value={from} />
      <fieldset>
        <legend className="text-[0.875rem] font-medium">{t.category}</legend>
        <div className="mt-2 grid gap-2">
          {t.categories.map((c) => (
            <label key={c.value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-paper px-3.5 py-3 text-[0.9375rem] has-[:checked]:border-tika has-[:checked]:bg-gold-pale/40">
              <input type="radio" name="category" value={c.value} defaultChecked={c.value === "bug"} className="accent-[var(--color-tika)]" />
              {c.label}
            </label>
          ))}
        </div>
        <FieldError id="e-problem-category" message={e.category} />
      </fieldset>
      <label className="block">
        <span className="text-[0.875rem] font-medium">{t.message}</span>
        <textarea name="message" rows={6} maxLength={2000} required placeholder={t.placeholder} className="input mt-2 w-full resize-y" />
        <FieldError id="e-problem-message" message={e.message} />
      </label>
      <button type="submit" disabled={pending} className="btn w-full !rounded-full disabled:opacity-60">
        {pending ? t.sending : t.send}
      </button>
      {pending && offline && (
        <p className="text-center text-[0.8125rem] text-tika" aria-live="polite">
          {t.waiting}
        </p>
      )}
      {state.message && !state.ok && (
        <p className="text-center text-[0.8125rem] text-error" aria-live="polite">
          {state.message}
        </p>
      )}
    </form>
  );
}
