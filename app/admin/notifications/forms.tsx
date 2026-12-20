"use client";

import { useActionState, useState } from "react";
import { sendBroadcast } from "@/app/actions/brand-collabs";
import { sendTestJoinNoticeAction } from "@/app/actions/join-notice";
import { FieldError, FormMessage, PendingButton } from "@/components/forms";
import { broadcastLinks, broadcastTemplates, collabText } from "@/content/brand-collabs";
import { fillRenewal } from "@/lib/brand-collabs";
import { joinNotice } from "@/content/join-notice";
import type { ActionState } from "@/lib/validation";

const t = joinNotice.admin;

/** "Send test notification": to the admin's own devices; the result shows as the admin popup. */
export function TestNoticeForm() {
  const [state, action, pending] = useActionState(sendTestJoinNoticeAction, {} as ActionState);
  return (
    <form action={action}>
      <PendingButton pending={pending} pendingLabel={t.testing} className="btn btn-sm">
        {t.test}
      </PendingButton>
      <FormMessage state={state} />
    </form>
  );
}

type Option = { id: string; name: string; count?: number };
const DEFAULT_LINK = "/app/notifications";

type Audience = "all" | "field" | "member" | "expiring";
type Window = { days: number; count: number };

/**
 * "Send a notification": a title, a message and the page it opens, to every member, a field's
 * members, one member, or members whose membership ends soon (a renewal reminder, with each
 * member's own {left} and {date}). "Start from" fills the form with a ready-made message.
 * The first tap on Send asks "Send to N members?"; the second sends.
 */
export function BroadcastForm({ total, fields, members, windows }: { total: number; fields: Option[]; members: Option[]; windows: Window[] }) {
  const b = collabText.broadcast;
  const [state, action, pending] = useActionState(sendBroadcast, {} as ActionState);
  const [audience, setAudience] = useState<Audience>("all");
  const [days, setDays] = useState(7);
  // A sample member, 3 days from the end, for the preview of {left} and {date}.
  const [sampleEnd] = useState(() => new Date(Date.now() + 3 * 86_400_000));
  const [fieldId, setFieldId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [link, setLink] = useState<string>(DEFAULT_LINK);
  const e = state.errors ?? {};

  // After a send, start again with an empty form (adjusted while rendering).
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) {
      setTitle("");
      setText("");
      setLink(DEFAULT_LINK);
      setAudience("all");
      setFieldId("");
      setTargetId("");
      setDays(7);
      setConfirming(false);
    }
  }

  const applyTemplate = (tpl: (typeof broadcastTemplates)[number]) => {
    setTitle(tpl.title);
    setText(tpl.text);
    setLink(tpl.link);
    setAudience(tpl.audience);
    if (tpl.days) setDays(tpl.days);
    setConfirming(false);
  };

  const count =
    audience === "all"
      ? total
      : audience === "field"
        ? (fields.find((f) => f.id === fieldId)?.count ?? 0)
        : audience === "expiring"
          ? (windows.find((w) => w.days === days)?.count ?? 0)
          : targetId
            ? 1
            : 0;
  const shown = (s: string) => (audience === "expiring" ? fillRenewal(s, sampleEnd) : s);
  const ready = title.trim().length >= 2 && text.trim().length >= 2 && count > 0;

  return (
    <form
      action={action}
      onChange={() => setConfirming(false)}
      // Enter in a field never sends: only the second tap does.
      onSubmit={(ev) => {
        if (!confirming) ev.preventDefault();
      }}
      className="space-y-5"
      noValidate
    >
      <div>
        <p className="label">{b.startFrom}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {broadcastTemplates.map((tpl) => (
            <button key={tpl.id} type="button" onClick={() => applyTemplate(tpl)} className="min-h-9 rounded-full border border-line px-4 text-sm hover:border-ink">
              {tpl.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="b-title" className="label">
            {b.title}
          </label>
          <input id="b-title" name="title" maxLength={60} value={title} onChange={(ev) => setTitle(ev.target.value)} className="input" aria-invalid={!!e.title || undefined} />
          <FieldError id="e-title" message={e.title} />
        </div>
        <div>
          <label htmlFor="b-link" className="label">
            {b.link}
          </label>
          <select id="b-link" name="link" className="input" value={link} onChange={(ev) => setLink(ev.target.value)}>
            {broadcastLinks.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
          <FieldError id="e-link" message={e.link} />
        </div>
      </div>
      <div>
        <label htmlFor="b-text" className="label">
          {b.text}
        </label>
        <textarea id="b-text" name="text" rows={3} maxLength={200} value={text} onChange={(ev) => setText(ev.target.value)} className="input" aria-invalid={!!e.text || undefined} />
        <p className="hint text-right tabular-nums">{text.length}/200</p>
        {audience === "expiring" && <p className="hint">{b.placeholders}</p>}
        <FieldError id="e-text" message={e.text} />
      </div>

      <fieldset>
        <legend className="label">{b.audience}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(
            [
              ["all", b.all(total)],
              ["field", b.field],
              ["member", b.member],
              ["expiring", b.expiring],
            ] as const
          ).map(([v, label]) => (
            <label
              key={v}
              className="flex min-h-10 cursor-pointer items-center rounded-full border border-line px-4 text-sm has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-ivory has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tika"
            >
              <input type="radio" name="audience" value={v} checked={audience === v} onChange={() => setAudience(v)} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
        {audience === "field" && (
          <div className="mt-3 max-w-sm">
            <select name="fieldId" aria-label={b.pickField} value={fieldId} onChange={(ev) => setFieldId(ev.target.value)} className="input">
              <option value="">{b.pickField}</option>
              {fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.count ?? 0})
                </option>
              ))}
            </select>
            <FieldError id="e-fieldId" message={e.fieldId} />
          </div>
        )}
        {audience === "expiring" && (
          <div className="mt-3 max-w-sm">
            <select name="days" aria-label={b.pickWindow} value={days} onChange={(ev) => setDays(Number(ev.target.value))} className="input">
              {windows.map((w) => (
                <option key={w.days} value={w.days}>
                  {b.within(w.days, w.count)}
                </option>
              ))}
            </select>
            <FieldError id="e-days" message={e.days} />
          </div>
        )}
        {audience === "member" && (
          <div className="mt-3 max-w-sm">
            <select name="targetId" aria-label={b.pickMember} value={targetId} onChange={(ev) => setTargetId(ev.target.value)} className="input">
              <option value="">{b.pickMember}</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <FieldError id="e-targetId" message={e.targetId} />
          </div>
        )}
      </fieldset>

      {/* What members will see. */}
      {(title || text) && (
        <div className="max-w-md rounded-xl bg-gold-pale/40 p-3 text-sm">
          <p className="text-xs text-mute">{b.from}</p>
          <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-ink">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" width={18} height={18} className="rounded" />
            {b.pushTitle}
          </p>
          <p className="text-ink/85">
            {shown(title) || "…"}: {shown(text) || "…"}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {confirming ? (
          <>
            <PendingButton pending={pending} pendingLabel={b.sending} className="btn btn-sm">
              {b.confirm(count)}
            </PendingButton>
            <button type="button" className="btn-ghost text-sm" onClick={() => setConfirming(false)} disabled={pending}>
              {b.cancel}
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-sm disabled:opacity-50" disabled={!ready} onClick={() => setConfirming(true)}>
            {b.send}
          </button>
        )}
      </div>
      <FormMessage state={state} />
    </form>
  );
}
