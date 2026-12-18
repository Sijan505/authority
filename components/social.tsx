"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { deleteMyConciergeMessage, editMyConciergeMessage } from "@/app/actions/concierge";
import { Avatar } from "@/components/Avatar";
import { connect, disconnect, editMessage, forwardMessage, forwardTargets, mentionSuggestions, reactToMessage, removeGroupMessage, respond, sendGroupMessage, sendMessage, unsendMessage } from "@/app/actions/social";
import { usePhotoAttach } from "@/components/community";
import { useAutoGrow } from "@/components/useAutoGrow";
import { MESSAGE_EDIT_MINUTES, REACTION_EMOJI } from "@/config/site";
import { copy } from "@/content/copy";
import "./messenger.css";
import type { ActionState } from "@/lib/validation";

const t = copy.social;
const initial: ActionState = {};

function Submit({ className, children, name, value }: { className: string; children: React.ReactNode; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={`${className} disabled:opacity-60`}>
      {children}
    </button>
  );
}

function Error({ state }: { state: ActionState }) {
  return !state.ok && state.message ? <p className="mt-1 text-sm text-error">{state.message}</p> : null;
}

/** Connect / Requested / Accept + Decline, depending on how the viewer relates to this member. `full`: full-width buttons for profile cards. */
export function ConnectButton({
  userId,
  relation,
  connectionId,
  size = "sm",
  full = false,
}: {
  userId: string;
  relation: "none" | "sent" | "received" | "connected";
  connectionId?: string;
  size?: "sm" | "lg";
  full?: boolean;
}) {
  const [cState, connectAction] = useActionState(connect, initial);
  const [rState, respondAction] = useActionState(respond, initial);
  const [dState, disconnectAction] = useActionState(disconnect, initial);
  const btn = `${size === "lg" ? "btn" : "btn btn-sm"} !rounded-lg ${full ? "w-full" : ""}`;
  const form = full ? "w-full" : "";

  if (relation === "received" && connectionId) {
    return (
      <form action={respondAction} className={`flex gap-2 ${full ? "w-full" : "flex-wrap"}`}>
        <input type="hidden" name="connectionId" value={connectionId} />
        <Submit className={`${btn} ${full ? "flex-1 !px-2" : ""}`} name="decision" value="accept">
          {t.accept}
        </Submit>
        <Submit className={`${btn} btn-alt ${full ? "flex-1 !px-2" : ""}`} name="decision" value="decline">
          {t.decline}
        </Submit>
        <Error state={rState} />
      </form>
    );
  }
  if (relation === "sent") {
    return (
      <form action={disconnectAction} className={form}>
        <input type="hidden" name="userId" value={userId} />
        <Submit className={`${btn} btn-alt`}>{t.requested}</Submit>
        <Error state={dState} />
      </form>
    );
  }
  if (relation === "connected") return null;
  return (
    <form action={connectAction} className={form}>
      <input type="hidden" name="userId" value={userId} />
      <Submit className={btn}>{t.connect}</Submit>
      <Error state={cState} />
    </form>
  );
}

/** Small text button: withdraw a request or remove a connection. */
export function DisconnectButton({ userId, label, confirm }: { userId: string; label: string; confirm?: string }) {
  const [state, action] = useActionState(disconnect, initial);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="userId" value={userId} />
      <Submit className="link text-sm">{label}</Submit>
      <Error state={state} />
    </form>
  );
}

/** How far (px) a message is swiped before letting go replies to it. */
const SWIPE_REPLY_AT = 64;
/** Fired by a message's Reply option; the composer on the page picks it up. */
const REPLY_EVENT = "authority:reply";
type ReplyTarget = { id: string; name: string; body: string };
type Person = { id: string; name: string; image: string | null };

/**
 * The message box at the bottom of a conversation. Enter sends; Shift+Enter adds a line.
 * A message's Reply option puts a "Replying to …" bar above it. In the members' group,
 * typing @ and a few letters suggests members to mention.
 */
export function MessageComposer({ to }: { to?: string }) {
  // Without a recipient it posts to the members' group chat.
  const [state, action] = useActionState(to ? sendMessage : sendGroupMessage, initial);
  const placeholder = to ? t.write : copy.group.write;
  const formRef = useRef<HTMLFormElement>(null);
  const photo = usePhotoAttach(state);
  const box = useAutoGrow({ trackComposer: true });
  const [reply, setReply] = useState<ReplyTarget | null>(null);
  const mention = useMentions(!to, box);
  // Messenger-style: the like shows while the box is empty, Send once there's something to send.
  const [hasText, setHasText] = useState(false);
  const [panel, setPanel] = useState<"emoji" | "attach" | null>(null);
  const [tab, setTab] = useState<keyof typeof t.emojiTabs>("recent");
  const canSend = hasText || photo.hasPhoto;

  // After a send, the reply bar and remembered mentions go too (the form itself resets below).
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.ok) {
      setReply(null);
      mention.clear();
      setHasText(false);
    }
  }
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  useEffect(() => {
    const onReply = (e: Event) => {
      setReply((e as CustomEvent<ReplyTarget>).detail);
      box.current?.focus();
    };
    window.addEventListener(REPLY_EVENT, onReply);
    return () => window.removeEventListener(REPLY_EVENT, onReply);
  }, [box]);

  /** Puts an emoji at the caret without opening the keyboard, so the tray stays in view. */
  const insertEmoji = (e: string) => {
    const el = box.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    el.setRangeText(e, start, el.selectionEnd ?? start, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    setHasText(true);
  };
  /** The like: sends a single 👍 straight away. */
  const [, startLike] = useTransition();
  const sendLike = () => {
    const form = formRef.current;
    if (!form) return;
    const fd = new FormData(form);
    fd.set("body", "👍");
    setPanel(null);
    startLike(() => action(fd));
  };
  const pickPhoto = (f: File) => {
    setPanel(null);
    void photo.pick(f);
  };

  return (
    <form ref={formRef} action={photo.attach(action)} className="app-composer ms-composer fixed inset-x-0 z-30 px-2.5 pt-2 pb-2.5">
      {to && <input type="hidden" name="to" value={to} />}
      <input type="hidden" name="replyTo" value={reply?.id ?? ""} />
      {!to && <input type="hidden" name="mentions" value={JSON.stringify(mention.ids)} />}
      {reply && (
        <div className="mx-auto mb-1.5 flex max-w-xl items-center gap-2 border-l-2 border-tika px-3">
          <span className="min-w-0 flex-1">
            <span className="block text-[0.75rem] font-medium">{t.replyingTo(reply.name)}</span>
            <span className="block truncate text-[0.8125rem] text-mute">{reply.body}</span>
          </span>
          <button type="button" aria-label={t.cancelReply} onClick={() => setReply(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-mute hover:text-ink">
            ✕
          </button>
        </div>
      )}
      {(photo.preview || photo.busy) && (
        <div className="mx-auto mb-1 max-w-xl px-1">
          {photo.busy ? <p className="text-[0.8125rem] text-mute">{copy.comments.preparing}</p> : photo.preview}
        </div>
      )}
      <div className="relative mx-auto max-w-xl">
        {mention.list}
        {panel === "emoji" && (
          <div className="ms-tray -mx-2.5 -mt-2 mb-2 px-3 pt-2.5 pb-1.5">
            <div role="tablist" aria-label={t.emoji} className="mb-2 flex gap-3.5 text-[0.75rem]">
              {(Object.keys(t.emojiTabs) as (keyof typeof t.emojiTabs)[]).map((k) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={tab === k ? "font-bold text-tika" : "text-mute"}>
                  {t.emojiTabs[k].label}
                </button>
              ))}
            </div>
            <div className="grid max-h-36 grid-cols-8 justify-items-center gap-1 overflow-y-auto pb-1">
              {t.emojiTabs[tab].list.map((e) => (
                <button key={e} type="button" onClick={() => insertEmoji(e)} aria-label={e} className="grid h-9 w-9 place-items-center rounded-lg text-[1.3rem] leading-none hover:bg-gold-pale">
                  {e}
                </button>
              ))}
            </div>
          </div>
        )}
        {panel === "attach" && (
          <div className="ms-tray -mx-2.5 -mt-2 mb-2 grid grid-cols-4 gap-2 px-3.5 pt-3 pb-3.5 text-center">
            {([false, true] as const).map((camera) => (
              <label key={String(camera)} className={`flex cursor-pointer flex-col items-center gap-1.5 text-[0.6875rem] ${photo.busy ? "pointer-events-none opacity-50" : ""}`}>
                <input
                  type="file"
                  accept="image/*"
                  capture={camera ? "environment" : undefined}
                  className="peer sr-only"
                  disabled={photo.busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) pickPhoto(file);
                  }}
                />
                <span className="ms-tile grid h-[52px] w-[52px] place-items-center rounded-[18px] peer-focus-visible:ring-2 peer-focus-visible:ring-tika">
                  {camera ? <CameraIcon /> : <PhotoIcon />}
                </span>
                {camera ? t.camera : t.photo}
              </label>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <button
            type="button"
            aria-label={panel === "attach" ? t.closeAttach : t.attach}
            aria-expanded={panel === "attach"}
            onClick={() => setPanel((p) => (p === "attach" ? null : "attach"))}
            className={`ms-round grid h-9 w-9 shrink-0 place-items-center rounded-full mb-0.5 transition-transform ${panel === "attach" ? "rotate-45" : ""}`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          <div className="ms-field flex min-h-10 min-w-0 flex-1 items-end gap-1.5 rounded-[20px] pr-1 pl-3.5">
            <label htmlFor="m-body" className="sr-only">
              {placeholder}
            </label>
            <textarea
              ref={box}
              id="m-body"
              name="body"
              rows={1}
              maxLength={2000}
              placeholder={t.composerPlaceholder}
              onInput={(e) => {
                setHasText(e.currentTarget.value.trim().length > 0);
                mention.update();
              }}
              onClick={mention.update}
              onFocus={() => setPanel(null)}
              onKeyDown={(e) => {
                if (mention.onKeyDown(e)) return;
                if (e.key === "Escape" && reply) setReply(null);
                if (e.key === "Enter" && !e.shiftKey && !window.matchMedia("(pointer: coarse)").matches) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              onBlur={() => window.setTimeout(mention.close, 150)}
              className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-base outline-none placeholder:text-mute"
            />
            <button
              type="button"
              aria-label={t.emoji}
              aria-expanded={panel === "emoji"}
              onClick={() => setPanel((p) => (p === "emoji" ? null : "emoji"))}
              className={`mb-[5px] grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full ${panel === "emoji" ? "ms-icon-on" : "ms-icon"}`}
            >
              <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" />
              </svg>
            </button>
          </div>
          {canSend ? (
            <Submit className="ms-round mb-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full">
              <span className="sr-only">{t.send}</span>
              <svg viewBox="0 0 24 24" className="ml-0.5 h-[17px] w-[17px]" fill="currentColor" aria-hidden="true">
                <path d="M4 3.5 21 12 4 20.5l2.2-7.3L14 12l-7.8-1.2z" />
              </svg>
            </Submit>
          ) : (
            <>
              <span className="ms-tools flex h-10 shrink-0 items-center">{photo.buttons(true)}</span>
              <button type="button" onClick={sendLike} aria-label={t.sendLike} className="grid h-10 w-9 shrink-0 place-items-center text-[1.35rem] leading-none">
                👍
              </button>
            </>
          )}
        </div>
      </div>
      <Error state={state} />
      {photo.error && <p className="mx-auto mt-1 max-w-xl text-sm text-error">{photo.error}</p>}
    </form>
  );
}

function PhotoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[20px] w-[20px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15.5 9.5h.01" />
    </svg>
  );
}
function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[20px] w-[20px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" />
    </svg>
  );
}

/**
 * @mentions for the group composer: watches the word being typed at the caret and, when it
 * starts with @, suggests matching members. Picking one writes "@Name " into the box and
 * remembers their id; the server only keeps those whose @Name is still in the text.
 */
function useMentions(enabled: boolean, box: React.RefObject<HTMLTextAreaElement | null>) {
  const [query, setQuery] = useState<{ start: number; q: string } | null>(null);
  const [found, setFound] = useState<Person[]>([]);
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<Person[]>([]);

  useEffect(() => {
    if (!query?.q) return;
    let alive = true;
    const id = window.setTimeout(() => {
      mentionSuggestions(query.q)
        .then((list) => {
          if (!alive) return;
          setFound(list);
          setActive(0);
        })
        .catch(() => {});
    }, 150);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [query?.q]);

  const close = () => setQuery(null);
  const update = () => {
    const el = box.current;
    if (!enabled || !el) return;
    const caret = el.selectionStart ?? el.value.length;
    const m = el.value.slice(0, caret).match(/(?:^|\s)@([^\s@]{0,30})$/);
    setQuery(m ? { start: caret - m[1].length - 1, q: m[1] } : null);
  };
  const pick = (p: Person) => {
    const el = box.current;
    if (!el || !query) return;
    const caret = el.selectionStart ?? el.value.length;
    const insert = `@${p.name} `;
    el.setRangeText(insert, query.start, caret, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
    setPicked((list) => (list.some((x) => x.id === p.id) ? list : [...list, p]));
    setQuery(null);
  };
  const open = !!query?.q && found.length > 0;

  /** Arrow keys, Enter and Tab work the suggestion list while it's open; true if the key was used. */
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
      return true;
    }
    if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      pick(found[active]);
      return true;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return true;
    }
    return false;
  };

  const list = open ? (
    <ul role="listbox" aria-label={t.mentionHint} className="absolute inset-x-0 bottom-full mb-2 overflow-hidden rounded-2xl border border-line bg-paper py-1 shadow-xl">
      {found.map((p, i) => (
        <li key={p.id} role="option" aria-selected={i === active}>
          <button
            type="button"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => pick(p)}
            className={`flex w-full items-center gap-3 px-3 py-2 text-left ${i === active ? "bg-gold-pale/60" : ""}`}
          >
            {p.id === "everyone" ? (
              <>
                <span className="ig-mine grid h-8 w-8 shrink-0 place-items-center rounded-full text-[0.9375rem] font-semibold" aria-hidden="true">
                  @
                </span>
                <span className="min-w-0">
                  <span className="block truncate">@everyone</span>
                  <span className="block truncate text-[0.75rem] text-mute">{t.everyoneHint}</span>
                </span>
              </>
            ) : (
              <>
                <Avatar name={p.name} image={p.image} size={32} />
                <span className="truncate">{p.name}</span>
              </>
            )}
          </button>
        </li>
      ))}
    </ul>
  ) : null;

  return { ids: picked.map((p) => p.id), list, update, onKeyDown, close, clear: () => setPicked([]) };
}

const TZ = "Asia/Kathmandu";
const sentLabel = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  return `${day} · ${time}`;
};

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and some in-app web views: copy through a hidden text box.
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    box.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  }
}

/**
 * Wraps a message bubble with Instagram-style actions. Long-press it (or right-click, or the
 * ⋯ button on a computer) for a sheet showing when it was sent, with Copy (any message), Edit
 * (your own, within MESSAGE_EDIT_MINUTES), Unsend (your own) and, for admins in the group, Remove.
 */
export function MessageMenu({
  kind,
  messageId,
  body,
  sentAt,
  mine,
  canCopy = true,
  canRemove = false,
  readOnly = false,
  author = "",
  canReply = false,
  canForward = false,
  canReact = false,
  myReaction = null,
  className = "",
  children,
}: {
  kind: "dm" | "group" | "concierge";
  messageId: string;
  body: string;
  sentAt: string;
  mine: boolean;
  canCopy?: boolean;
  canRemove?: boolean;
  /** Copy only, no Edit / Unsend / Remove (e.g. the team's messages or the original request). `mine` then only sets the side. */
  readOnly?: boolean;
  /** Who wrote it, for the composer's "Replying to …" bar. */
  author?: string;
  canReply?: boolean;
  canForward?: boolean;
  canReact?: boolean;
  /** The emoji the viewer reacted with, if any: picking it again takes it away. */
  myReaction?: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const editBox = useAutoGrow({ on: editing });
  const [copied, setCopied] = useState(false);
  const [forwarding, setForwarding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const press = useRef<number | null>(null);
  // Swipe to reply, like Messenger and Instagram: their messages to the right, yours to the left.
  const swipe = useRef<{ x: number; y: number; horizontal: boolean | null; armed: boolean } | null>(null);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);

  // Escape closes the sheet; the page behind it doesn't scroll while it's open.
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  if (!mine && !canRemove && !canCopy && !canReply && !canForward && !canReact) return <div className={className}>{children}</div>;

  const openMenu = () => {
    setCanEdit(!readOnly && mine && Date.now() - Date.parse(sentAt) < MESSAGE_EDIT_MINUTES * 60_000);
    setError(null);
    navigator.vibrate?.(10);
    setOpen(true);
  };
  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current);
    press.current = null;
  };
  const run = (fn: () => Promise<{ ok?: boolean; message?: string }>, after?: () => void) =>
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        setOpen(false);
        after?.();
      } else setError(res.message ?? copy.errors.generic);
    });

  const react = (emoji: string) => run(() => reactToMessage({ kind: kind as "dm" | "group", messageId, emoji }));
  const startReply = () => {
    setOpen(false);
    window.dispatchEvent(new CustomEvent<ReplyTarget>(REPLY_EVENT, { detail: { id: messageId, name: mine ? t.you : author, body: body || t.photoPreview } }));
  };

  const doCopy = async () => {
    const ok = await copyText(body);
    setOpen(false);
    if (ok) setCopied(true);
  };
  const unsend = () => {
    if (kind === "concierge") {
      if (!window.confirm(t.deleteConfirm)) return;
      run(() => deleteMyConciergeMessage({ messageId }));
      return;
    }
    if (!window.confirm(t.unsendConfirm)) return;
    run(() => unsendMessage({ kind, messageId }));
  };
  const remove = () => {
    if (!window.confirm(copy.group.removeConfirm)) return;
    const fd = new FormData();
    fd.set("messageId", messageId);
    run(() => removeGroupMessage(initial, fd));
  };
  const save = (form: HTMLFormElement) => {
    const next = String(new FormData(form).get("body") ?? "").trim();
    run(() => (kind === "concierge" ? editMyConciergeMessage({ messageId, body: next }) : editMessage({ kind, messageId, body: next })), () => setEditing(false));
  };

  if (editing) {
    return (
      <form
        className={`w-80 max-w-[85%] ${mine ? "ml-auto" : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          save(e.currentTarget);
        }}
      >
        <label htmlFor={`edit-${messageId}`} className="mb-1 block px-3 text-[0.75rem] font-medium text-mute">
          {t.editing}
        </label>
        <textarea
          id={`edit-${messageId}`}
          name="body"
          ref={editBox}
          defaultValue={body}
          rows={1}
          maxLength={2000}
          required
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
            if (e.key === "Enter" && !e.shiftKey && !window.matchMedia("(pointer: coarse)").matches) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className="ig-input max-h-48 w-full resize-none rounded-[22px] px-4 py-2.5 text-base"
        />
        <div className="mt-1.5 flex justify-end gap-1">
          <button type="button" onClick={() => setEditing(false)} className="min-h-9 rounded-full px-4 text-sm text-mute hover:text-ink">
            {t.cancel}
          </button>
          <button type="submit" disabled={pending} className="ig-send min-h-9 rounded-full px-4 text-sm disabled:opacity-60">
            {t.save}
          </button>
        </div>
        {error && <p className="mt-1 text-right text-sm text-error">{error}</p>}
      </form>
    );
  }

  const item = "flex w-full items-center justify-between px-5 py-3.5 text-left text-[1rem] disabled:opacity-50";
  const swipeDir = mine ? -1 : 1;

  return (
    <div
      className={`group relative select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] ${className}`}
      onContextMenu={(e) => {
        e.preventDefault();
        openMenu();
      }}
      data-no-swipe
      onTouchStart={(e) => {
        cancelPress();
        press.current = window.setTimeout(openMenu, 420);
        const p = e.touches[0];
        swipe.current = canReply && e.touches.length === 1 ? { x: p.clientX, y: p.clientY, horizontal: null, armed: false } : null;
      }}
      onTouchMove={(e) => {
        const sw = swipe.current;
        const p = e.touches[0];
        const dx = sw ? p.clientX - sw.x : 0;
        const dy = sw ? p.clientY - sw.y : 0;
        if (!sw || Math.abs(dx) > 8 || Math.abs(dy) > 8) cancelPress();
        if (!sw) return;
        // Decide once, on the first real movement: sideways towards the middle is a swipe; anything else scrolls.
        if (sw.horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) sw.horizontal = Math.abs(dx) > Math.abs(dy) * 1.2 && dx * swipeDir > 0;
        if (!sw.horizontal) return;
        setDragging(true);
        const pulled = Math.max(0, dx * swipeDir);
        // Follows the finger up to the reply point, then resists.
        const shown = pulled < SWIPE_REPLY_AT ? pulled : SWIPE_REPLY_AT + (pulled - SWIPE_REPLY_AT) * 0.25;
        setDrag(shown * swipeDir);
        const armed = pulled >= SWIPE_REPLY_AT;
        if (armed && !sw.armed) navigator.vibrate?.(10);
        sw.armed = armed;
      }}
      onTouchEnd={() => {
        cancelPress();
        const armed = swipe.current?.armed;
        swipe.current = null;
        setDragging(false);
        setDrag(0);
        if (armed) startReply();
      }}
      onTouchCancel={() => {
        cancelPress();
        swipe.current = null;
        setDragging(false);
        setDrag(0);
      }}
    >
      {canReply && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-mute ${mine ? "right-0" : "left-0"} ${
            Math.abs(drag) >= SWIPE_REPLY_AT ? "bg-ink/10 text-ink" : ""
          }`}
          style={{ opacity: Math.min(1, Math.abs(drag) / SWIPE_REPLY_AT), transform: `translateY(-50%) scale(${0.6 + 0.4 * Math.min(1, Math.abs(drag) / SWIPE_REPLY_AT)})` }}
        >
          <ReplyIcon />
        </span>
      )}
      <div
        className="touch-pan-y"
        style={{
          // No transform at rest: a transformed bubble gets its own layer, and the menu's blurred
          // backdrop then shows a rectangle around every message.
          transform: drag || open ? `translateX(${drag}px)${open ? " scale(0.97)" : ""}` : undefined,
          transition: dragging ? "none" : "transform 260ms cubic-bezier(0.34, 1.4, 0.64, 1)",
        }}
      >
        {children}
      </div>
      <button
        type="button"
        aria-label={t.moreActions}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openMenu}
        className={`absolute top-1/2 hidden h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-mute opacity-0 group-hover:opacity-100 hover:bg-ink/5 hover:text-ink focus-visible:opacity-100 [@media(pointer:fine)]:grid ${
          mine ? "right-full mr-1" : "left-full ml-1"
        }`}
      >
        ⋯
      </button>

      {open &&
        createPortal(
          <div className="ig-sheet-backdrop fixed inset-0 z-[70] flex flex-col justify-end" onPointerDown={(e) => e.target === e.currentTarget && setOpen(false)}>
            <div role="dialog" aria-modal="true" aria-label={t.moreActions} className="ig-sheet mx-auto w-full max-w-md px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
              {canReact && (
                <div className={`mb-2 flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div role="group" aria-label={t.react} className="flex gap-0.5 rounded-full bg-paper px-1.5 py-1 shadow-xl">
                    {REACTION_EMOJI.map((e) => (
                      <button
                        key={e}
                        type="button"
                        disabled={pending}
                        aria-pressed={myReaction === e}
                        onClick={() => react(e)}
                        className={`grid h-11 w-11 place-items-center rounded-full text-[1.5rem] transition-transform hover:scale-125 active:scale-110 ${myReaction === e ? "bg-gold-pale" : ""}`}
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {/* The message itself, lifted above the actions. */}
              <div className={`mb-3 flex ${mine ? "justify-end" : "justify-start"}`}>
                <p className={`ig-bubble ${mine ? "ig-mine" : "ig-theirs"} ig-single max-w-[85%] break-words whitespace-pre-line shadow-lg`}>
                  <span className="line-clamp-6">{body}</span>
                </p>
              </div>
              <div className="overflow-hidden rounded-2xl bg-paper text-ink shadow-xl">
                <p className="border-b border-line px-5 py-3 text-center text-[0.8125rem] text-mute">
                  {t.sent} {sentLabel(sentAt)}
                </p>
                <div className="divide-y divide-line">
                  {canReply && (
                    <button type="button" onClick={startReply} className={item}>
                      {t.replyTo} <ReplyIcon />
                    </button>
                  )}
                  {canForward && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setForwarding(true);
                      }}
                      className={item}
                    >
                      {t.forward} <ForwardIcon />
                    </button>
                  )}
                  {canCopy && (
                    <button type="button" onClick={doCopy} className={item}>
                      {t.copy} <CopyIcon />
                    </button>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setOpen(false);
                        setEditing(true);
                      }}
                      className={item}
                    >
                      {t.edit} <EditIcon />
                    </button>
                  )}
                  {mine && !readOnly && (
                    <button type="button" disabled={pending} onClick={unsend} className={`${item} text-error`}>
                      {kind === "concierge" ? t.delete : t.unsend} <TrashIcon />
                    </button>
                  )}
                  {!mine && canRemove && !readOnly && (
                    <button type="button" disabled={pending} onClick={remove} className={`${item} text-error`}>
                      {copy.group.remove} <TrashIcon />
                    </button>
                  )}
                </div>
                {error && <p className="px-5 pb-3 text-sm text-error">{error}</p>}
              </div>
              <button type="button" onClick={() => setOpen(false)} className="mt-2 w-full rounded-2xl bg-paper py-3.5 text-[1rem] font-medium text-ink shadow-xl">
                {t.cancel}
              </button>
            </div>
          </div>,
          document.body,
        )}
      {forwarding && createPortal(<ForwardSheet kind={kind as "dm" | "group"} messageId={messageId} onClose={() => setForwarding(false)} />, document.body)}
      {copied &&
        createPortal(
          <div role="status" className="ig-toast fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[70] flex justify-center">
            <span className="rounded-full bg-ink px-4 py-2 text-sm text-ivory shadow-lg">{t.copied}</span>
          </div>,
          document.body,
        )}
    </div>
  );
}

function SheetIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 opacity-80" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const CopyIcon = () => <SheetIcon d="M9 9h10v11H9zM5 15V4h10" />;
const EditIcon = () => <SheetIcon d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />;
const ReplyIcon = () => <SheetIcon d="M10 7.5 4.5 12l5.5 4.5M5 12h9a5.5 5.5 0 0 1 5.5 5.5" />;
const ForwardIcon = () => <SheetIcon d="M14 7.5 19.5 12 14 16.5M19 12h-9a5.5 5.5 0 0 0-5.5 5.5" />;
const TrashIcon = () => <SheetIcon d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />;

/** Re-reads the screen every few seconds while it is visible, so new messages appear. */
export function LiveRefresh({ every = 4000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && router.refresh();
    const id = window.setInterval(tick, every);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router, every]);
  return null;
}

/** Pick who to forward a message to: the members' group, or one of your conversations. */
function ForwardSheet({ kind, messageId, onClose }: { kind: "dm" | "group"; messageId: string; onClose: () => void }) {
  const [targets, setTargets] = useState<{ group: boolean; people: Person[] } | null>(null);
  const [search, setSearch] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    forwardTargets()
      .then((r) => alive && setTargets(r))
      .catch(() => alive && setTargets({ group: false, people: [] }));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      alive = false;
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const send = async (to: string) => {
    setBusy(to);
    setError(null);
    try {
      const res = await forwardMessage({ kind, messageId, to });
      if (res.ok) setSent((s) => [...s, to]);
      else setError(res.message ?? copy.errors.generic);
    } catch {
      setError(copy.errors.generic);
    } finally {
      setBusy(null);
    }
  };

  const q = search.trim().toLowerCase();
  const rows: { id: string; name: string; image: string | null; group?: boolean }[] = [
    ...(targets?.group ? [{ id: "group", name: copy.group.name, image: null, group: true }] : []),
    ...(targets?.people ?? []),
  ].filter((r) => !q || r.name.toLowerCase().includes(q));

  return (
    <div className="ig-sheet-backdrop fixed inset-0 z-[75] flex flex-col justify-end" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={t.forwardTitle} className="ig-sheet mx-auto flex max-h-[80svh] w-full max-w-md flex-col rounded-t-3xl bg-paper pb-[calc(env(safe-area-inset-bottom)+0.75rem)] text-ink shadow-xl">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="font-medium">{t.forwardTitle}</h2>
          <button type="button" onClick={onClose} aria-label={t.cancel} className="grid h-9 w-9 place-items-center rounded-full text-mute hover:text-ink">
            ✕
          </button>
        </div>
        <div className="px-4 pb-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.forwardSearch}
            aria-label={t.forwardSearch}
            className="ig-input w-full rounded-full px-4 py-2 text-base outline-none"
          />
        </div>
        <ul className="min-h-24 flex-1 overflow-y-auto overscroll-contain px-2">
          {!targets && <li className="px-3 py-6 text-center text-sm text-mute">{t.loading}</li>}
          {targets && rows.length === 0 && <li className="px-3 py-6 text-center text-sm text-mute">{t.forwardNone}</li>}
          {rows.map((r) => {
            const done = sent.includes(r.id);
            return (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                {r.group ? (
                  <span className="ig-mine grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold">A</span>
                ) : (
                  <Avatar name={r.name} image={r.image} size={40} />
                )}
                <span className="min-w-0 flex-1 truncate">{r.name}</span>
                <button
                  type="button"
                  disabled={done || busy === r.id}
                  onClick={() => send(r.id)}
                  className={`min-h-9 rounded-full px-4 text-sm ${done ? "border border-line text-mute" : "ig-send"} disabled:opacity-70`}
                >
                  {done ? t.forwardSent : busy === r.id ? "…" : t.forwardSend}
                </button>
              </li>
            );
          })}
        </ul>
        {error && <p className="px-5 pt-2 text-sm text-error">{error}</p>}
      </div>
    </div>
  );
}

/** The emoji pills under a bubble. Tapping one adds that reaction, or takes yours away. */
export function Reactions({ kind, messageId, mine, list }: { kind: "dm" | "group"; messageId: string; mine: boolean; list: { emoji: string; count: number; mine: boolean }[] }) {
  const [pending, startTransition] = useTransition();
  if (!list.length) return null;
  return (
    <div className={`relative z-[1] -mt-1.5 flex flex-wrap gap-1 px-2 ${mine ? "justify-end" : "justify-start"}`}>
      {list.map((r) => (
        <button
          key={r.emoji}
          type="button"
          disabled={pending}
          aria-pressed={r.mine}
          aria-label={t.reactedBy(r.emoji, r.count)}
          onClick={() => startTransition(async () => void (await reactToMessage({ kind, messageId, emoji: r.emoji })))}
          className="chat-react flex h-6 items-center gap-0.5 rounded-full px-1.5 text-[0.8125rem] leading-none disabled:opacity-60"
        >
          <span>{r.emoji}</span>
          {r.count > 1 && <span className="text-[0.6875rem] text-mute tabular-nums">{r.count}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * Keeps a conversation scrolled to the newest message: on open, and when one arrives while you're
 * near the bottom. Opened from a link to one message (#m-…, e.g. a mention), it goes to that one.
 */
export function ScrollToEnd({ count }: { count: number }) {
  const first = useRef(true);
  useEffect(() => {
    const target = first.current && window.location.hash.startsWith("#m-") ? document.getElementById(window.location.hash.slice(1)) : null;
    if (target) {
      target.scrollIntoView({ block: "center" });
      target.classList.add("chat-flash");
    } else {
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 240;
      if (first.current || nearBottom) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: first.current ? "auto" : "smooth" });
    }
    first.current = false;
  }, [count]);
  // Tapping a reply's quote jumps to the original: flash it there too.
  useEffect(() => {
    const onHash = () => {
      const el = window.location.hash.startsWith("#m-") ? document.getElementById(window.location.hash.slice(1)) : null;
      if (!el) return;
      el.classList.remove("chat-flash");
      void el.offsetWidth;
      el.classList.add("chat-flash");
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return null;
}
