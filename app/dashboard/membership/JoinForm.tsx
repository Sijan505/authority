"use client";

import { useState } from "react";
import { submitPayment } from "@/app/actions/member";
import { FieldError, FormMessage, PendingButton, useKeepValuesAction } from "@/components/forms";
import { availableMethods, cycleLabels, formatNPR, packages, paymentMethods, proPriceOf, type CycleId, type MethodId } from "@/config/pricing";
import { copy } from "@/content/copy";
import "./membership.css";

const t = copy.join;
const cycles = Object.keys(cycleLabels) as CycleId[];
const yearlySaving = proPriceOf("MONTHLY") * 12 - proPriceOf("YEARLY");
const savePct = Math.round((yearlySaving / (proPriceOf("MONTHLY") * 12)) * 100);

/**
 * Membership: the plan (Monthly or Yearly, with what it includes), then "Confirm your
 * membership": a preview of the member card, what is due, how to pay, and the proof of payment.
 * There is one plan. `preview`: the same form for admins (Admin → Payments), with nothing sent.
 */
export function JoinForm({ preview = false, renew = false, name = "", memberNo = "" }: { preview?: boolean; renew?: boolean; name?: string; memberNo?: string }) {
  const [state, onSubmit, pending] = useKeepValuesAction(submitPayment);
  const [cycle, setCycle] = useState<CycleId>("YEARLY");
  const methods = availableMethods();
  const [method, setMethod] = useState<MethodId>(methods[0]);
  const price = formatNPR(proPriceOf(cycle));
  const m = paymentMethods[method];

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

  const toConfirm = () => document.getElementById("mb-confirm")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <form onSubmit={preview ? (e) => e.preventDefault() : onSubmit} className="space-y-4" noValidate>
      {/* 1. The plan */}
      <fieldset className="mb-toggle" aria-invalid={!!state.errors?.cycle || undefined} aria-describedby={state.errors?.cycle ? "e-cycle" : undefined}>
        <legend className="sr-only">{t.chooseCycle}</legend>
        {cycles.map((id, i) => (
          <label key={id}>
            <input id={i === 0 ? "f-cycle" : undefined} type="radio" name="cycle" value={id} checked={cycle === id} onChange={() => setCycle(id)} className="sr-only" />
            <span>
              {cycleLabels[id]}
              {id === "YEARLY" && savePct > 0 && <small>{t.saveShort(savePct)}</small>}
            </span>
          </label>
        ))}
      </fieldset>
      <FieldError id="e-cycle" message={state.errors?.cycle} />

      <div className="mb-tier">
        {cycle === "YEARLY" && yearlySaving > 0 && <span className="mb-pick">{t.best}</span>}
        <p className="mb-nm">{packages.PRO.name}</p>
        <p className="mb-price">
          <b>
            {price} <small>{cycle === "YEARLY" ? t.perYearShort : t.perMonthShort}</small>
          </b>
          <span>{cycle === "YEARLY" ? t.billedYearly(formatNPR(Math.round(proPriceOf("YEARLY") / 12))) : t.billedMonthly}</span>
        </p>
        {cycle === "YEARLY" && yearlySaving > 0 && <p className="mt-1 text-[0.75rem] font-semibold text-tika">{t.save(formatNPR(yearlySaving))}</p>}
        <ul>
          {packages.PRO.features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <button type="button" onClick={toConfirm} className="mb-cta">
          {renew ? t.renewCta : t.joinCta}
        </button>
      </div>
      <p className="mb-foot">{t.plansFoot}</p>

      {/* 2. Confirm and pay */}
      <h2 id="mb-confirm" className="mb-h scroll-mt-24 pt-4">
        {t.confirm} <em>{t.confirmEm}</em>
      </h2>
      <div className="mb-card" aria-hidden="true">
        <div className="l">{t.cardLabel}</div>
        <div className="n">{name || packages.PRO.name}</div>
        <div className="meta">{t.cardStarts}</div>
        {memberNo && <div className="id">{memberNo}</div>}
      </div>

      <div className="mb-sum">
        <div>
          <span>{t.plan}</span>
          <b>
            {price} {cycle === "YEARLY" ? t.perYearShort : t.perMonthShort}
          </b>
        </div>
        <div>
          <span>{t.period}</span>
          <b>{t.periodDays[cycle]}</b>
        </div>
        <div>
          <span>{t.starts}</span>
          <b>{t.startsValue}</b>
        </div>
        <div className="tot">
          <span>{t.due}</span>
          <b>{price}</b>
        </div>
      </div>

      <fieldset className="space-y-2" aria-invalid={!!state.errors?.method || undefined} aria-describedby={state.errors?.method ? "e-method" : undefined}>
        <legend className="sr-only">{t.chooseMethod}</legend>
        {methods.map((id, i) => (
          <label key={id} className="mb-opt">
            <input id={i === 0 ? "f-method" : undefined} type="radio" name="method" value={id} checked={method === id} onChange={() => setMethod(id)} className="sr-only" />
            <i aria-hidden="true" />
            {t.payWith(paymentMethods[id].name)}
            {methods.length === 1 && <small>{t.only}</small>}
          </label>
        ))}
        <FieldError id="e-method" message={state.errors?.method} />
      </fieldset>

      <div className="mb-panel">
        <p className="ed-kicker">
          {t.instructions}: {m.name}
        </p>
        {m.qr && (
          <div className="mt-3 flex flex-col items-center rounded-xl bg-white p-4">
            <p className="text-center text-[0.875rem] text-[#3b1a12]">{t.scanToPay}</p>
            {/* A scanned bank QR: kept pixel-sharp so banking apps can read it. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.qr} alt={t.qrAlt} width={227} height={226} className="mt-3 h-auto w-52 [image-rendering:pixelated]" />
          </div>
        )}
        {m.details && (
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
            {m.details.map((d) => (
              <div key={d.label} className="min-w-0">
                <dt className="text-[0.8125rem] text-mute">{d.label}</dt>
                <dd className="selectable mt-0.5 font-medium break-words tabular-nums">{d.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <ol className="mt-4 space-y-2">
          {m.instructions.map((line, i) => (
            <li key={line} className="selectable flex gap-3 text-[0.9375rem]">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold-pale text-[0.6875rem] font-medium text-mute tabular-nums">{i + 1}</span>
              {line}
            </li>
          ))}
        </ol>
      </div>

      <fieldset disabled={preview} className="mb-panel space-y-5">
        <legend className="sr-only">{t.proof}</legend>
        <p className="ed-kicker">{t.proof}</p>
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

      <FormMessage state={state} />
      {preview ? (
        <button type="button" disabled className="mb-join cursor-not-allowed">
          {t.submitNow(price)}
        </button>
      ) : (
        <PendingButton pending={pending} pendingLabel={t.submitting} className="mb-join">
          {t.submitNow(price)}
        </PendingButton>
      )}
      <p className="mb-safe">{t.afterSubmit}</p>
    </form>
  );
}
