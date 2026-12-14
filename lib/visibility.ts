// Who sees which messages. A member only sees messages and notifications created at or after
// the moment their current membership began (users.joined_at, UTC). Every message, unread-count
// and notification query on the server goes through these two helpers.

type VisibilityUser = { role: string; status: string; joinedAt: Date | null; createdAt: Date };

/**
 * The earliest moment whose messages and notifications this user may see. Admins see everything
 * (null). A member with no joinedAt falls back to their account's creation date, so a missing
 * value never opens up older history.
 */
export function userSince(user: VisibilityUser): Date | null {
  if (user.role === "ADMIN" && user.status !== "SUSPENDED") return null;
  return user.joinedAt ?? user.createdAt;
}

/** Prisma filter: created at or after `since`, or no filter for admins (null). */
export function sinceWhere(since: Date | null): { createdAt?: { gte: Date } } {
  return since ? { createdAt: { gte: since } } : {};
}
