import { CardFace } from "@/components/MemberCard";
import { copy } from "@/content/copy";
import type { CardData } from "@/lib/member-card";

// Plays once per app session: hidden before first paint if it already ran. This script only runs
// on a full page load, not when the app's screens mount again on the way back from a page outside
// the app (Fields, an article), so <html> also gets a mark once the intro is done, and the CSS
// ("App intro" in globals.css) keeps it hidden from then on. The mark goes on after the intro's
// 3.2 seconds, well after the page has hydrated.
const skipIfSeen = `try{var k="authority-app-intro",h=document.documentElement;if(sessionStorage.getItem(k)){document.getElementById("app-intro").hidden=true}else{sessionStorage.setItem(k,"1")}setTimeout(function(){h.classList.add("app-intro-seen")},3300)}catch(e){}`;

/**
 * The app's opening (timings in globals.css, "App intro"), different from the
 * website's curtain: on soft ivory, the member's own membership card (photo,
 * name, number, QR) rises and tilts into place, the star draws itself, a gold light
 * passes across, and it lifts away into the dashboard. Pure CSS, so the app is never
 * stuck behind it; reduced-motion visitors skip it.
 */
export function AppIntro({ card }: { card: CardData | null }) {
  return (
    <>
      <div id="app-intro" className="app-intro" aria-hidden="true" suppressHydrationWarning>
        <div className="app-intro-card">
          <div className="app-intro-sheen-clip">
            <div className="app-intro-sheen" />
          </div>
          <CardFace card={card} intro />
        </div>
        <p className="app-intro-fade app-intro-tagline font-serif italic">{copy.brand.tagline}</p>
      </div>
      <script dangerouslySetInnerHTML={{ __html: skipIfSeen }} />
    </>
  );
}
