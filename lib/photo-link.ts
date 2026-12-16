import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// A phone showing a notification loads its picture without the member's sign-in cookie, so a
// sender's photo in a notification uses a link signed for that one photo, valid for three days
// (long enough for a phone that was off to get the notification).

const DAYS = 3;
const secret = () => process.env.NEXTAUTH_SECRET ?? "";
const sign = (id: string, until: number) => createHmac("sha256", secret()).update(`photo:${id}:${until}`).digest("base64url").slice(0, 32);

/** The member's photo for a notification: a signed link to their uploaded photo, their Google photo, or none. */
export function notificationPhoto(u: { id: string; image: string | null; photoUpdatedAt: Date | null }) {
  if (u.photoUpdatedAt && secret()) {
    // Whole days, so a burst of messages shares one URL and the phone loads it once.
    const until = Math.ceil(Date.now() / 86_400_000) + DAYS;
    return `/api/photo/${u.id}?v=${u.photoUpdatedAt.getTime()}&until=${until}&sig=${sign(u.id, until)}`;
  }
  return u.image?.startsWith("https://") ? u.image : null;
}

/** True if the link was signed here for this photo and hasn't run out. */
export function validPhotoLink(id: string, until: string | null, sig: string | null) {
  const day = Number(until);
  if (!secret() || !sig || !Number.isInteger(day) || day * 86_400_000 < Date.now()) return false;
  const want = Buffer.from(sign(id, day));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}
