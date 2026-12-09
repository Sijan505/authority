"use client";

import { useEffect, useRef, useState } from "react";
import { submitRequest } from "@/app/actions/concierge";
import { FieldError, FormMessage, PendingButton, useKeepValuesAction } from "@/components/forms";
import { conciergeCategories } from "@/config/site";
import { copy } from "@/content/copy";
import { CategoryIcon } from "./icons";

const t = copy.app.concierge;

/** New request for the Request Desk. Clears itself after a successful send. */
export function ConciergeForm({ initialCategory }: { initialCategory: string }) {
  const [state, onSubmit, pending] = useKeepValuesAction(submitRequest);
  const [category, setCategory] = useState(initialCategory);
  const formRef = useRef<HTMLFormElement>(null);
  const detailsRef = useRef<HTMLTextAreaElement>(null);
  const errors = state.errors ?? {};

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  /** An idea chip picks its category and starts the request for you. */
  const pickIdea = (idea: { category: string; start: string }) => {
    setCategory(idea.category);
    const box = detailsRef.current;
    if (!box) return;
    box.value = idea.start;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  };

  const label = "block text-[0.8125rem] font-medium text-ink";

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="ed-card space-y-6 p-5">
      <div>
        <p className="ed-kicker">{t.ideasLabel}</p>
        <div className="swipe-rail -mx-5 mt-2.5 flex gap-2 overflow-x-auto px-5">
          {t.ideas.map((idea) => (
            <button
              key={idea.label}
              type="button"
              onClick={() => pickIdea(idea)}
              className="shrink-0 rounded-full border border-line bg-ivory px-3.5 py-1.5 font-serif text-[0.9375rem] italic text-tika transition-colors hover:border-tika"
            >
              {idea.label}
            </button>
          ))}
        </div>
      </div>

      <fieldset>
        <legend className={label}>{t.category}</legend>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {conciergeCategories.map((c) => {
            const on = category === c;
            return (
              <label
                key={c}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-[0.75rem] leading-tight transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-tika ${
                  on ? "border-tika bg-tika/[0.07] text-tika" : "border-line text-ink hover:border-ink/40"
                }`}
              >
                <input type="radio" name="category" value={c} checked={on} onChange={() => setCategory(c)} className="sr-only" />
                <CategoryIcon category={c} className="h-6 w-6" />
                {c}
              </label>
            );
          })}
        </div>
        <FieldError id="e-category" message={errors.category} />
      </fieldset>

      <div>
        <label htmlFor="c-details" className={label}>
          {t.details}
        </label>
        <p id="h-details" className="mt-0.5 text-[0.8125rem] text-mute">
          {t.detailsHint}
        </p>
        <textarea
          ref={detailsRef}
          id="c-details"
          name="details"
          rows={4}
          maxLength={2000}
          required
          placeholder={t.detailsPlaceholder}
          aria-invalid={!!errors.details || undefined}
          aria-describedby={`h-details${errors.details ? " e-details" : ""}`}
          className="ig-input mt-2.5 w-full resize-none rounded-2xl px-4 py-3 font-serif text-[1.125rem] leading-snug placeholder:text-mute/70"
        />
        <FieldError id="e-details" message={errors.details} />
      </div>

      <div className="grid grid-cols-6 gap-3">
        {[
          { name: "city", label: t.city, span: "col-span-3", placeholder: "Kathmandu", type: "text" },
          { name: "date", label: t.date, span: "col-span-3", placeholder: t.datePlaceholder, type: "text" },
          { name: "people", label: t.people, span: "col-span-2", placeholder: "2", type: "number" },
        ].map((f) => (
          <div key={f.name} className={f.span}>
            <label htmlFor={`c-${f.name}`} className={label}>
              {f.label} <span className="font-normal text-mute">({t.optional})</span>
            </label>
            <input
              id={`c-${f.name}`}
              name={f.name}
              type={f.type}
              inputMode={f.type === "number" ? "numeric" : undefined}
              min={f.type === "number" ? 1 : undefined}
              max={f.type === "number" ? 50 : undefined}
              maxLength={80}
              placeholder={f.placeholder}
              aria-invalid={!!errors[f.name] || undefined}
              className="ig-input mt-2 w-full rounded-xl px-3.5 py-2.5 text-base placeholder:text-mute/70"
            />
            <FieldError id={`e-${f.name}`} message={errors[f.name]} />
          </div>
        ))}
      </div>

      <div>
        <PendingButton pending={pending} pendingLabel={t.submitting} className="btn w-full !rounded-full">
          {t.submit}
        </PendingButton>
        <FormMessage state={state} />
        <p className="mt-3 text-center text-[0.8125rem] text-mute">{t.note}</p>
      </div>
    </form>
  );
}
