"use client";

import { useSyncExternalStore } from "react";
import { accountText } from "@/content/account-page";
import { CHAT_BG_KEY, CHAT_BGS, isChatBg, type ChatBg } from "@/lib/chat-background";

const CHANGE = "authority:chat-bg";
const subscribe = (cb: () => void) => {
  window.addEventListener(CHANGE, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CHANGE, cb);
    window.removeEventListener("storage", cb);
  };
};

function readChoice(): ChatBg {
  try {
    const v = window.localStorage.getItem(CHAT_BG_KEY);
    return isChatBg(v) ? v : "plain";
  } catch {
    return "plain";
  }
}

function apply(bg: ChatBg) {
  const h = document.documentElement;
  if (bg === "plain") delete h.dataset.chatBg;
  else h.dataset.chatBg = bg;
}

/** Four swatches (Plain, Logo, Wine, Slate) for the chat wallpaper, in the Account menu. */
export function ChatBackgroundPicker() {
  const t = accountText.chatBg;
  const choice = useSyncExternalStore(subscribe, readChoice, () => "plain" as ChatBg);

  const pick = (bg: ChatBg) => {
    try {
      window.localStorage.setItem(CHAT_BG_KEY, bg);
    } catch {}
    apply(bg);
    window.dispatchEvent(new Event(CHANGE));
  };

  return (
    <fieldset>
      <legend className="mt-4 mb-0.5 text-[0.625rem] tracking-[0.2em] text-mute uppercase">{t.heading}</legend>
      <p className="mb-2 text-[0.6875rem] text-mute">{t.note}</p>
      <div className="grid grid-cols-4 gap-2">
        {CHAT_BGS.map((bg) => (
          <label
            key={bg}
            className={`chat-bg-swatch chat-bg-${bg} relative block h-14 cursor-pointer overflow-hidden rounded-xl border border-line has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-tika ${choice === bg ? "ring-2 ring-tika" : ""}`}
          >
            <input type="radio" name="chat-bg" value={bg} checked={choice === bg} onChange={() => pick(bg)} className="sr-only" />
            <small className="absolute inset-x-0 bottom-0 bg-paper/90 py-0.5 text-center text-[0.625rem] font-semibold text-ink">{t[bg]}</small>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
