"use client";

import { useActionState } from "react";
import {
  adminDeleteMessage,
  adminDeleteRequest,
  adminEditMessage,
  adminEditRequest,
  adminSetRepliesLocked,
  replyToRequest,
} from "@/app/actions/concierge";
import { usePhotoAttach } from "@/components/community";
import { FieldError, FormMessage, SubmitButton } from "@/components/forms";
import { conciergePhotoUrl } from "@/lib/comment-photos";
import { conciergeCategories } from "@/config/site";
import { copy } from "@/content/copy";
import type { ActionState } from "@/lib/validation";

const initial: ActionState = {};

/** Status, and an optional message the member sees in their app. */
export function ReplyForm({ id, status }: { id: string; status: string }) {
  const [state, action] = useActionState(replyToRequest, initial);
  const photo = usePhotoAttach(state);
  const labels = copy.app.concierge.status;
  return (
    <form action={photo.attach(action)} className="req-composer mt-4">
      <input type="hidden" name="id" value={id} />
      <label className="block">
        <span className="sr-only">Reply to the member (shown in their app)</span>
        <textarea name="message" rows={3} maxLength={2000} className="req-composer-input" placeholder="Write a reply… the member sees it in their app" />
      </label>
      {photo.preview && <div className="px-3 pb-2">{photo.preview}</div>}
      <div className="req-composer-bar">
        <span className="flex items-center gap-1">
          {photo.buttons(true)}
          {photo.busy && <span className="text-xs text-mute">{copy.comments.preparing}</span>}
        </span>
        <label className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-mute">Status</span>
          <select name="status" defaultValue={status} className="input mt-0 py-1 text-sm">
            {Object.entries(labels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <SubmitButton className="btn btn-sm" pending="Sending…">
          Send
        </SubmitButton>
      </div>
      {photo.error && <p className="px-3 pb-2 text-sm text-error">{photo.error}</p>}
      <FormMessage state={state} />
    </form>
  );
}

/** Edit a request's topic, details, city, date and people. */
export function EditRequestForm({
  request,
}: {
  request: { id: string; category: string; details: string; city: string | null; date: string | null; people: number | null };
}) {
  const [state, action] = useActionState(adminEditRequest, initial);
  const e = state.errors ?? {};
  return (
    <form action={action} className="mt-3 grid gap-3 sm:grid-cols-6">
      <input type="hidden" name="id" value={request.id} />
      <label className="block sm:col-span-6">
        <span className="text-sm text-mute">Topic</span>
        <select name="category" defaultValue={request.category} className="input mt-1">
          {conciergeCategories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label className="block sm:col-span-6">
        <span className="text-sm text-mute">Request</span>
        <textarea name="details" defaultValue={request.details} rows={3} maxLength={2000} required className="input mt-1" />
        <FieldError id={`e-d-${request.id}`} message={e.details} />
      </label>
      <label className="block sm:col-span-2">
        <span className="text-sm text-mute">City</span>
        <input name="city" defaultValue={request.city ?? ""} maxLength={80} className="input mt-1" />
      </label>
      <label className="block sm:col-span-2">
        <span className="text-sm text-mute">When</span>
        <input name="date" defaultValue={request.date ?? ""} maxLength={80} className="input mt-1" />
      </label>
      <label className="block sm:col-span-2">
        <span className="text-sm text-mute">People</span>
        <input name="people" type="number" min={1} max={50} defaultValue={request.people ?? ""} className="input mt-1" />
        <FieldError id={`e-p-${request.id}`} message={e.people} />
      </label>
      <div className="sm:col-span-6">
        <SubmitButton className="btn btn-sm">Save request</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

/** Lock or unlock member replies. */
export function LockButton({ id, locked }: { id: string; locked: boolean }) {
  const [state, action] = useActionState(adminSetRepliesLocked, initial);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="locked" value={locked ? "0" : "1"} />
      <SubmitButton className="adm-manage">{locked ? "Unlock replies" : "Lock replies"}</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function DeleteRequestButton({ id }: { id: string }) {
  const [state, action] = useActionState(adminDeleteRequest, initial);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm("Delete this request and its whole conversation? This can't be undone.")) ev.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <SubmitButton className="sh-remove">Delete request</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** One message in the thread, with Edit and Delete. */
export function MessageItem({
  message,
}: {
  message: { id: string; body: string; fromTeam: boolean; when: string; edited: boolean; photo: { id: string; width: number; height: number } | null };
}) {
  const [editState, editAction] = useActionState(adminEditMessage, initial);
  const [delState, delAction] = useActionState(adminDeleteMessage, initial);
  return (
    <li className={`req-msg ${message.fromTeam ? "req-msg-team" : "req-msg-member"}`}>
      <div className="req-bubble">
        <p className="req-msg-meta">
          {message.fromTeam ? "Request Desk" : "Member"} · {message.when}
          {message.edited && " · edited"}
        </p>
        {message.body && <p className="mt-1 whitespace-pre-line">{message.body}</p>}
        {message.photo && (
          <a href={conciergePhotoUrl(message.photo.id)} target="_blank" rel="noopener" className="mt-2 block w-fit">
            {/* Served from our own API, so next/image doesn't apply. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={conciergePhotoUrl(message.photo.id, true)}
              alt={message.fromTeam ? "Photo sent by the Request Desk" : "Photo sent by the member"}
              width={message.photo.width}
              height={message.photo.height}
              loading="lazy"
              className="h-auto max-h-64 w-auto max-w-full rounded-xl border border-line"
            />
          </a>
        )}
      </div>
      <div className="req-msg-tools">
        <details>
          <summary className="cursor-pointer">Edit</summary>
          <form action={editAction} className="mt-2 space-y-2">
            <input type="hidden" name="messageId" value={message.id} />
            <textarea name="body" defaultValue={message.body} rows={3} maxLength={2000} className="input text-sm" />
            <SubmitButton className="btn btn-sm">Save</SubmitButton>
            <FormMessage state={editState} />
          </form>
        </details>
        <form
          action={delAction}
          onSubmit={(ev) => {
            if (!window.confirm("Delete this message?")) ev.preventDefault();
          }}
        >
          <input type="hidden" name="messageId" value={message.id} />
          <SubmitButton className="req-msg-delete">Delete</SubmitButton>
          <FormMessage state={delState} />
        </form>
      </div>
    </li>
  );
}
