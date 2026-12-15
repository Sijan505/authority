"use client";

import { useActionState, useState } from "react";
import {
  createExchangePost,
  deleteExchangePost,
  renewExchangePost,
  reportExchange,
  respondExchangeInterest,
  sendExchangeInterest,
  shareExchangeContact,
} from "@/app/actions/exchange";
import { usePhotoAttach } from "@/components/community";
import { FieldError, FormMessage, SubmitButton } from "@/components/forms";
import { copy } from "@/content/copy";
import { DESCRIPTION_MAX, TITLE_MAX } from "@/lib/exchange-rules";
import type { ActionState } from "@/lib/validation";

const t = copy.exchange;
const initial: ActionState = {};

/** "Open to collab": field, title, description and an optional photo. Goes to an admin first. */
export function ExchangePostForm({ fields, defaultFieldId }: { fields: { id: string; name: string }[]; defaultFieldId?: string }) {
  const [state, action] = useActionState(createExchangePost, initial);
  const photo = usePhotoAttach(state);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const e = state.errors ?? {};

  if (state.ok) {
    return (
      <div role="status" className="ed-card p-6 text-center">
        <p className="font-serif text-[1.375rem]">{t.status.PENDING}</p>
        <p className="mt-2 text-mute">{state.message}</p>
        <a href="/app/exchange/mine" className="btn mt-5 w-full !rounded-full">
          {t.mine}
        </a>
      </div>
    );
  }

  return (
    <form action={photo.attach(action)} className="space-y-5">
      <div>
        <label htmlFor="x-field" className="label">
          {t.new.field}
        </label>
        <select id="x-field" name="fieldId" required defaultValue={defaultFieldId ?? ""} className="input text-base" aria-describedby="x-field-h">
          <option value="" disabled>
            {t.new.field}
          </option>
          {fields.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <p id="x-field-h" className="hint mt-1">
          {t.new.fieldHint}
        </p>
        <FieldError id="x-field-e" message={e.fieldId} />
      </div>

      <div>
        <label htmlFor="x-title" className="label">
          {t.new.heading}
        </label>
        <input
          id="x-title"
          name="title"
          required
          maxLength={TITLE_MAX}
          value={title}
          onChange={(ev) => setTitle(ev.target.value)}
          className="input text-base"
          aria-invalid={!!e.title || undefined}
          aria-describedby="x-title-h"
        />
        <p id="x-title-h" className="hint mt-1">
          {t.new.headingHint} {title.length}/{TITLE_MAX}
        </p>
        <FieldError id="x-title-e" message={e.title} />
      </div>

      <div>
        <label htmlFor="x-desc" className="label">
          {t.new.description}
        </label>
        <textarea
          id="x-desc"
          name="description"
          required
          rows={5}
          maxLength={DESCRIPTION_MAX}
          value={description}
          onChange={(ev) => setDescription(ev.target.value)}
          className="input text-base"
          aria-invalid={!!e.description || undefined}
          aria-describedby="x-desc-h"
        />
        <p id="x-desc-h" className="hint mt-1">
          {t.new.descriptionHint} {description.length}/{DESCRIPTION_MAX}
        </p>
        <FieldError id="x-desc-e" message={e.description} />
      </div>

      <div>
        <p className="label">{t.new.photo}</p>
        {photo.preview}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {photo.buttons()}
          {photo.busy && <span className="text-[0.8125rem] text-mute">{copy.comments.preparing}</span>}
        </div>
        <FieldError id="x-photo-e" message={photo.error} />
      </div>

      <SubmitButton className="btn w-full !rounded-full" pending="Sending…">
        {t.new.submit}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** "Interested": one tap (a heart, social-feed style), then filled and disabled for this member. */
export function InterestButton({ postId, sent }: { postId: string; sent: boolean }) {
  const [state, action] = useActionState(sendExchangeInterest, initial);
  const done = sent || !!state.ok;
  const heart = "M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z";
  return (
    <form action={action}>
      <input type="hidden" name="postId" value={postId} />
      {done ? (
        <button type="button" disabled aria-disabled="true" className="ig-mine inline-flex min-h-10 cursor-default items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
            <path d={heart} />
          </svg>
          {t.interestSent}
        </button>
      ) : (
        <SubmitButton
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-paper px-4 text-[0.9375rem] font-medium transition-colors hover:border-[#d62976] hover:text-[#d62976]"
          pending="Sending…"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
            <path d={heart} />
          </svg>
          {t.interested}
        </SubmitButton>
      )}
      {!state.ok && <FormMessage state={state} />}
    </form>
  );
}

/** The poster's answer to an interest request. */
export function RespondButtons({ interestId }: { interestId: string }) {
  const [state, action] = useActionState(respondExchangeInterest, initial);
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="flex flex-wrap gap-2">
      <input type="hidden" name="interestId" value={interestId} />
      <SubmitButton name="decision" value="accept" className="btn btn-sm !rounded-full">
        {t.accept}
      </SubmitButton>
      <SubmitButton name="decision" value="decline" className="btn-ghost btn-sm !rounded-full">
        {t.decline}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Opt in (or out) of sharing contact details with one person. */
export function ShareContactButton({ interestId, shared }: { interestId: string; shared: boolean }) {
  const [state, action] = useActionState(shareExchangeContact, initial);
  return (
    <form action={action}>
      <input type="hidden" name="interestId" value={interestId} />
      <input type="hidden" name="share" value={shared ? "0" : "1"} />
      <SubmitButton className={shared ? "btn btn-sm !rounded-full" : "btn-ghost btn-sm !rounded-full"}>
        {shared ? `✓ ${t.shared}` : t.share}
      </SubmitButton>
      <p className="mt-1 text-[0.8125rem] text-mute">{t.shareHint}</p>
      <FormMessage state={state} />
    </form>
  );
}

export function RenewButton({ postId }: { postId: string }) {
  const [state, action] = useActionState(renewExchangePost, initial);
  return (
    <form action={action}>
      <input type="hidden" name="postId" value={postId} />
      <SubmitButton className="btn btn-sm !rounded-full">{t.renew}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function DeletePostButton({ postId }: { postId: string }) {
  const [state, action] = useActionState(deleteExchangePost, initial);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm("Delete this post? Its interest requests go with it.")) ev.preventDefault();
      }}
    >
      <input type="hidden" name="postId" value={postId} />
      <SubmitButton className="link text-sm">Delete post</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Report a post or a request: a short reason, sent to the admins. */
export function ExchangeReportButton({ targetType, targetId }: { targetType: "post" | "interest"; targetId: string }) {
  const [state, action] = useActionState(reportExchange, initial);
  const [open, setOpen] = useState(false);
  if (state.ok) return <p className="text-sm text-brown">{t.reported}</p>;
  return (
    <div>
      <button type="button" className="link text-sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t.report}
      </button>
      {open && (
        <form action={action} className="mt-2">
          <input type="hidden" name="targetType" value={targetType} />
          <input type="hidden" name="targetId" value={targetId} />
          <label htmlFor={`xr-${targetId}`} className="hint block">
            {t.reportReason}
          </label>
          <input id={`xr-${targetId}`} name="reason" required maxLength={500} className="input text-base" />
          <FieldError id={`xr-e-${targetId}`} message={state.errors?.reason} />
          <SubmitButton className="btn-ghost mt-2">{copy.discussion.reportSubmit}</SubmitButton>
          <FormMessage state={state} />
        </form>
      )}
    </div>
  );
}
