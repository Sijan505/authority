import { LOGO_PATH } from "@/components/Decor";
import { copy } from "@/content/copy";
import type { CardData } from "@/lib/member-card";

// Plays once per app session: hidden before first paint if it already ran. A tap skips it.
const skipIfSeen = `try{var k="authority-app-intro",el=document.getElementById("app-intro");if(sessionStorage.getItem(k)){el.hidden=true}else{sessionStorage.setItem(k,"1");el.addEventListener("pointerdown",function(){el.hidden=true})}}catch(e){}`;

/**
 * The app's opening, about 2.4s (timings in globals.css, "App intro"):
 *   0.0s  the star draws itself in the accent, then a soft ripple pulses out of it
 *   0.55s AUTHORITY rises letter by letter, from blurred to sharp
 *   1.05s a fine red rule draws; "Welcome back, <name>" and the member number appear
 *   1.75s the whole screen closes into the star, revealing the app beneath
 * Pure CSS, so the app is never stuck behind it; reduced-motion visitors skip it.
 */
export function AppIntro({ card }: { card: CardData | null }) {
  const first = (card?.name ?? "").trim().split(/\s+/)[0];
  const word = copy.brand.wordmark;
  return (
    <>
      <div id="app-intro" className="ai-root" aria-hidden="true" suppressHydrationWarning>
        <div className="ai-stage">
          <div className="ai-mark">
            <span className="ai-ripple" />
            <span className="ai-ripple ai-ripple-2" />
            <svg viewBox="0 0 48 48" className="ai-star" fill="none">
              <path d={LOGO_PATH} pathLength={1} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          </div>
          <p className="ai-word font-serif">
            {word.split("").map((ch, i) => (
              <span key={i} style={{ animationDelay: `${0.55 + i * 0.045}s` }}>
                {ch}
              </span>
            ))}
          </p>
          <span className="ai-rule" />
          <p className="ai-greet font-serif italic">{first ? copy.app.intro.welcome(first) : copy.brand.tagline}</p>
          {card?.number && <p className="ai-sub">{copy.app.memberNo(card.number)}</p>}
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: skipIfSeen }} />
    </>
  );
}
