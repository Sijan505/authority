"use client";

import { useState } from "react";
import { submitPayment } from "@/app/actions/member";
import { FieldError, FormMessage, PendingButton, useKeepValuesAction } from "@/components/forms";
import { availableMethods, cycleLabels, formatNPR, paymentMethods, proPriceOf, type CycleId, type MethodId } from "@/config/pricing";
import { copy } from "@/content/copy";

const t = copy.join;
const cycles = Object.keys(cycleLabels) as CycleId[];
const yearlySaving = proPriceOf("MONTHLY") * 12 - proPriceOf("YEARLY");

/** A numbered step card. */
function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="ed-card p-5 sm:p-6">
      <h3 className="flex items-center gap-3 font-serif text-[1.25rem]">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-tika font-sans text-[0.8125rem] font-medium text-paper">{n}</span>
        {title}
      </h3>
      <div className="mt-4">{children}</div>
    </div>
  );
}

/** A radio shown as a selectable card. */
const optionCard =
  "flex h-full cursor-pointer flex-col rounded-xl border-2 border-line bg-paper p-4 transition-colors hover:border-mute peer-checked:border-tika peer-checked:bg-tika/5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tika";

/**
 * Membership payment form. There is one plan, so there is no package choice. `preview`: the same
 * form for admins (Admin → Payments), working except that nothing can be sent.
 */
export function JoinForm({ preview = false }: { preview?: boolean }) {
  const [state, onSubmit, pending] = useKeepValuesAction(submitPayment);
  const [cycle, setCycle] = useState<CycleId>("YEARLY");
  const methods = availableMethods();
  const [method, setMethod] = useState<MethodId>(methods[0]);

  if (state.ok) {
    return (
      <div role="status" className="ed-card ed-stat-feature flex gap-4 p-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tika text-paper" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <p className="self-center text-[1.0625rem]">{state.message}</p>
      </div>
    );
  }

  return (
    <form onSubmit={preview ? (e) => e.preventDefault() : onSubmit} className="space-y-4" noValidate>
      <Step n={1} title={t.chooseCycle}>
        <fieldset aria-invalid={!!state.errors?.cycle || undefined} aria-describedby={state.errors?.cycle ? "e-cycle" : undefined}>
          <legend className="sr-only">{t.chooseCycle}</legend>
          <div className="grid grid-cols-2 gap-3">
            {cycles.map((id, i) => (
              <label key={id} className="block">
                <input
                  id={i === 0 ? "f-cycle" : undefined}
                  type="radio"
                  name="cycle"
                  value={id}
                  checked={cycle === id}
                  onChange={() => setCycle(id)}
                  className="peer sr-only"
                />
                <span className={optionCard}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium">{cycleLabels[id]}</span>
                    {id === "YEARLY" && yearlySaving > 0 && <span className="rounded-full bg-tika px-2 py-0.5 text-[0.6875rem] font-medium text-paper">{t.best}</span>}
                  </span>
                  <span className="mt-2 font-serif text-[1.5rem] leading-none tabular-nums">{formatNPR(proPriceOf(id))}</span>
                  <span className="mt-1 text-[0.8125rem] text-mute">{id === "YEARLY" && yearlySaving > 0 ? t.save(formatNPR(yearlySaving)) : t.perMonth}</span>
                </span>
              </label>
            ))}
          </div>
          <FieldError id="e-cycle" message={state.errors?.cycle} />
        </fieldset>
      </Step>

      <Step n={2} title={t.chooseMethod}>
        <fieldset aria-invalid={!!state.errors?.method || undefined} aria-describedby={state.errors?.method ? "e-method" : undefined}>
          <legend className="sr-only">{t.chooseMethod}</legend>
          <div className={`grid gap-3 ${methods.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {methods.map((id, i) => (
              <label key={id} className="block">
                <input
                  id={i === 0 ? "f-method" : undefined}
                  type="radio"
                  name="method"
                  value={id}
                  checked={method === id}
                  onChange={() => setMethod(id)}
                  className="peer sr-only"
                />
                <span className={`${optionCard} !flex-row items-center gap-3`}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-pale font-serif text-[1.125rem] text-tika" aria-hidden="true">
                    {paymentMethods[id].name.charAt(0)}
                  </span>
                  <span className="font-medium">{paymentMethods[id].name}</span>
                </span>
              </label>
            ))}
          </div>
          <FieldError id="e-method" message={state.errors?.method} />
        </fieldset>

        <div className="mt-4 rounded-xl bg-gold-pale/70 p-4">
          <p className="ed-kicker">
            {t.instructions}: {paymentMethods[method].name}
          </p>
          {paymentMethods[method].qr && (
            <div className="mt-3 flex flex-col items-center rounded-xl bg-white p-4">
              <p className="text-center text-[0.875rem] text-[#3b1a12]">{t.scanToPay}</p>
              {/* A scanned bank QR: kept pixel-sharp so banking apps can read it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={paymentMethods[method].qr} alt={t.qrAlt} width={227} height={226} className="mt-3 h-auto w-52 [image-rendering:pixelated]" />
            </div>
          )}
          {paymentMethods[method].details && (
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
              {paymentMethods[method].details!.map((d) => (
                <div key={d.label} className="min-w-0">
                  <dt className="text-[0.8125rem] text-mute">{d.label}</dt>
                  <dd className="selectable mt-0.5 font-medium break-words tabular-nums">{d.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <ol className="mt-4 space-y-2">
            {paymentMethods[method].instructions.map((line, i) => (
              <li key={line} className="selectable flex gap-3 text-[0.9375rem]">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-paper text-[0.6875rem] font-medium text-mute tabular-nums">{i + 1}</span>
                {line}
              </li>
            ))}
          </ol>
          <p className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-3">
            <span className="text-[0.875rem] text-mute">{t.amount}</span>
            <strong className="font-serif text-[1.5rem] font-normal tabular-nums">{formatNPR(proPriceOf(cycle))}</strong>
          </p>
        </div>
      </Step>

      <Step n={3} title={t.proof}>
        <fieldset disabled={preview} className="space-y-5">
          <div>
            <label htmlFor="f-reference" className="label">
              {t.reference}
            </label>
            <p id="h-reference" className="hint">
              {t.referenceHint}
            </p>
            <input
              id="f-reference"
              name="reference"
              maxLength={120}
              className="input"
              aria-invalid={!!state.errors?.reference || undefined}
              aria-describedby={`h-reference${state.errors?.reference ? " e-reference" : ""}`}
            />
            <FieldError id="e-reference" message={state.errors?.reference} />
          </div>

          <div>
            <label htmlFor="f-screenshot" className="label">
              {t.screenshot}
            </label>
            <p id="h-screenshot" className="hint">
              {t.screenshotHint}
            </p>
            <input
              id="f-screenshot"
              name="screenshot"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="input file:mr-3 file:rounded-full file:border-0 file:bg-gold-pale file:px-3 file:py-1 file:text-[0.8125rem] file:text-ink"
              aria-invalid={!!state.errors?.screenshot || undefined}
              aria-describedby={`h-screenshot${state.errors?.screenshot ? " e-screenshot" : ""}`}
            />
            <FieldError id="e-screenshot" message={state.errors?.screenshot} />
          </div>
        </fieldset>
      </Step>

      <FormMessage state={state} />
      {preview ? (
        <button type="button" disabled className="btn w-full cursor-not-allowed !rounded-full !py-3.5 opacity-60">
          {t.submit} · {formatNPR(proPriceOf(cycle))}
        </button>
      ) : (
        <PendingButton pending={pending} pendingLabel={t.submitting} className="btn w-full !rounded-full !py-3.5">
          {t.submit} · {formatNPR(proPriceOf(cycle))}
        </PendingButton>
      )}
      <p className="text-center text-[0.8125rem] text-mute">{t.afterSubmit}</p>
    </form>
  );
}
