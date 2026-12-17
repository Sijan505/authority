"use client";

import { useEffect, useState, useTransition } from "react";
import { setNotifyNewMembers } from "@/app/actions/join-notice";
import { deviceState } from "@/components/PushToggle";
import { joinNotice } from "@/content/join-notice";

const t = joinNotice.account;
const OFF_HERE = "This device isn't getting notifications, so it won't get these. Turn notifications on just above.";

/**
 * Account → "Notify me when new members join": a switch saved to the account, so it applies on
 * every device the member uses. Says so when this device itself has notifications off.
 */
export function JoinNoticeToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [note, setNote] = useState<string | null>(null);
  const [deviceOff, setDeviceOff] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    deviceState().then((s) => setDeviceOff(s !== "on"), () => setDeviceOff(true));
  }, []);

  const toggle = () => {
    const next = !on;
    setOn(next);
    start(async () => {
      const r = await setNotifyNewMembers(next);
      if (!r.ok) setOn(!next);
      setNote(r.message ?? null);
    });
  };

  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <span className="min-w-0">
          <span id="join-notice-label" className="block font-medium">
            {t.label}
          </span>
          <span className="mt-0.5 block text-[0.8125rem] text-mute">{t.hint}</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="join-notice-label"
          onClick={toggle}
          disabled={pending}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${on ? "bg-[#c9973f]" : "bg-line"}`}
        >
          <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : ""}`} />
        </button>
      </div>
      <p aria-live="polite" className="mt-2 text-[0.8125rem] text-mute empty:hidden">
        {note ?? (on && deviceOff ? OFF_HERE : "")}
      </p>
    </section>
  );
}
