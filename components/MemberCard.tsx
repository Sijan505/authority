import { LOGO_PATH } from "@/components/Decor";
import { copy } from "@/content/copy";
import type { CardData } from "@/lib/member-card";

/** 12 / 2027, as printed on a card. */
const validThru = (d: Date) => {
  const [m, y] = d.toLocaleDateString("en-GB", { month: "2-digit", year: "numeric", timeZone: "Asia/Kathmandu" }).split("/");
  return `${m} / ${y}`;
};
/** 000 042 */
const cardNumber = (n: number) => String(n).padStart(6, "0").replace(/^(\d{3})(\d+)$/, "$1 $2");

/**
 * The face of the Authority membership card, a landscape card on the theme's cream paper with
 * fine gold pinstripes: star and wordmark, a "Pro member" badge, the member's name, number, valid-thru
 * date and field, and the QR a partner venue scans. Sizes follow the card's width (cqw), so it
 * reads the same on Home, Account and in the intro. `intro` adds the intro's animation hooks
 * (globals.css, "App intro").
 */
export function CardFace({ card, intro = false }: { card: CardData | null; intro?: boolean }) {
  const c = copy.app.card;
  const fade = intro ? "app-intro-fade" : "";
  const name = card?.name || copy.app.tierGuest;
  const badge = !card ? c.guest : card.member ? c.pro : c.pending;
  const meta = [
    card?.number ? { label: c.number, value: cardNumber(card.number) } : null,
    card?.member && card.validUntil ? { label: c.validThru, value: validThru(card.validUntil) } : null,
    card?.field ? { label: c.field, value: card.field } : null,
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div className="mc">
      <span className="mc-stripes" aria-hidden="true" />
      <div className="mc-top">
        <div className="mc-brand">
          <svg viewBox="0 0 48 48" className={`${intro ? "app-intro-star" : ""} mc-star`} fill="none" aria-hidden="true">
            <path d={LOGO_PATH} pathLength={1} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <p className={`${intro ? "app-intro-word" : ""} mc-word font-serif`}>{copy.brand.wordmark}</p>
        </div>
        <span className={`${fade} mc-badge`}>{badge}</span>
      </div>

      <div className="mc-bottom">
        <div className={`${fade} mc-who`} style={intro ? { animationDelay: "1.35s" } : undefined}>
          <p className="mc-name font-serif">{name}</p>
          {meta.length > 0 && (
            <dl className="mc-meta">
              {meta.map((m) => (
                <div key={m.label}>
                  <dt>{m.label}</dt>
                  <dd>{m.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {card?.qr && <div className={`${fade} mc-qr card-qr`} role="img" aria-label={c.qrLabel} dangerouslySetInnerHTML={{ __html: card.qr }} />}
      </div>
    </div>
  );
}

/** The card as it sits on a page (home dashboard, account). */
export function MemberCard({ card }: { card: CardData | null }) {
  return (
    <div className="member-card relative mx-auto aspect-[1.586] w-full max-w-[400px] overflow-hidden">
      <CardFace card={card} />
    </div>
  );
}
