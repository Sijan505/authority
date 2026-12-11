"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { runAdminCommand } from "@/app/actions/admin-assistant";

type Message = { from: "you" | "assistant"; text: string; ok?: boolean };

const EXAMPLES = ["help", "list gaas chitwan", "find everest momo", "move Chiya Point up in gaas chitwan"];

/** The Admin → Assistant chat: each message is one command, answered by the server. */
export function AssistantChat() {
  const [messages, setMessages] = useState<Message[]>([
    { from: "assistant", text: 'Type a command to change places on the website, e.g. "list gaas chitwan". Type "help" to see them all.', ok: true },
  ]);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [messages]);

  const send = (command: string) => {
    const c = command.trim();
    if (!c || pending) return;
    setMessages((m) => [...m, { from: "you", text: c }]);
    setText("");
    start(async () => {
      const r = await runAdminCommand(c).catch(() => ({ ok: false, message: "Something went wrong. Please try again." }));
      setMessages((m) => [...m, { from: "assistant", text: r.message ?? "Done.", ok: r.ok }]);
      input.current?.focus();
    });
  };

  return (
    <div className="mt-6 flex max-w-3xl flex-col border border-gold/30 bg-paper">
      <div role="log" aria-live="polite" className="h-[60vh] min-h-80 space-y-3 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <div key={i} className={m.from === "you" ? "flex justify-end" : "flex"}>
            <p
              className={`max-w-[90%] rounded-2xl px-4 py-2.5 text-[0.9375rem] leading-relaxed whitespace-pre-wrap ${
                m.from === "you" ? "bg-ink text-ivory" : m.ok === false ? "border border-error/40 bg-error/5" : "bg-gold-pale"
              }`}
            >
              {m.text}
            </p>
          </div>
        ))}
        {pending && <p className="text-sm text-mute">Working…</p>}
        <div ref={end} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="flex gap-2 border-t border-gold/30 p-3"
      >
        <label htmlFor="assistant-input" className="sr-only">
          Command
        </label>
        <input
          ref={input}
          id="assistant-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
          autoComplete="off"
          placeholder='e.g. add Cafe X to gaas kathmandu as cafe at Jhamsikhel'
          className="input mt-0 flex-1 text-base"
        />
        <button type="submit" disabled={pending || !text.trim()} className="btn btn-sm">
          Send
        </button>
      </form>
      <div className="flex flex-wrap gap-2 border-t border-gold/30 p-3">
        {EXAMPLES.map((e) => (
          <button key={e} type="button" onClick={() => send(e)} disabled={pending} className="rounded-full bg-gold-pale px-3 py-1 text-[0.8125rem] hover:bg-line">
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
