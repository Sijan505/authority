/**
 * The Exchange's rules, kept free of the database so they can be tested on their own.
 * lib/exchange.ts turns them into queries.
 */

export const EXCHANGE_DAYS = 30; // a post stays up this long after approval (or renewal)
export const RENEW_WINDOW_DAYS = 7; // renewing opens this close to expiry
export const INTERESTS_PER_DAY = 10; // interest requests a member may send in 24 hours
export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 500;

const DAY = 86_400_000;

export type PostStatus = "PENDING" | "APPROVED" | "REJECTED" | "REMOVED";

/** When an approved (or renewed) post comes down. */
export function expiryFrom(start: Date) {
  return new Date(start.getTime() + EXCHANGE_DAYS * DAY);
}

/** Whole days left before it comes down (0 or less: expired). */
export function daysLeft(expiresAt: Date | null, now = new Date()) {
  if (!expiresAt) return 0;
  return Math.ceil((expiresAt.getTime() - now.getTime()) / DAY);
}

/** Members can renew a live post in its last week, or an expired one. */
export function canRenew(post: { status: string; expiresAt: Date | null }, now = new Date()) {
  return post.status === "APPROVED" && !!post.expiresAt && daysLeft(post.expiresAt, now) <= RENEW_WINDOW_DAYS;
}

/** Shown to members: approved and not yet expired. */
export function isLive(post: { status: string; expiresAt: Date | null }, now = new Date()) {
  return post.status === "APPROVED" && !!post.expiresAt && post.expiresAt > now;
}

/** The label for a post's state on the member's own list. */
export function displayStatus(post: { status: string; expiresAt: Date | null }, now = new Date()) {
  if (post.status === "APPROVED" && !isLive(post, now)) return "EXPIRED" as const;
  return post.status as PostStatus;
}

// Emails, and phone numbers: 7 or more digits, allowing spaces, dots, dashes and brackets.
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /(?:\+?\d[\s().-]*){7,}/;

/** Posts and requests never carry contact details: those are shared only by choice. */
export function hasContactDetails(text: string) {
  return EMAIL.test(text) || PHONE.test(text);
}

/** Whether another interest request is allowed, given how many were sent in the last 24 hours. */
export function underDailyLimit(sentInLastDay: number) {
  return sentInLastDay < INTERESTS_PER_DAY;
}

/** "Member" or "Authority team": the poster's standing, shown on each post. */
export function tierOf(user: { role: string }) {
  return user.role === "ADMIN" ? ("team" as const) : ("member" as const);
}
