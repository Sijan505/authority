"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { MESSAGE_EDIT_MINUTES } from "@/config/site";
import { copy } from "@/content/copy";
import { AccessError, assertPro, assertViewer, sinceWhere, visibleSince } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { notify, previewOf, pushTo } from "@/lib/notify";
import { notificationPhoto } from "@/lib/photo-link";
import { readPhoto } from "@/lib/upload-photo";
import { photoUrl } from "@/lib/photo";
import { activeMemberWhere, adminHasWritten, adminsWhoWrote, adminUserWhere, areConnected, blockedEitherWay, blockedIds, connectionBetween, isActiveMember } from "@/lib/social";
import { forwardSchema, groupMessageIdSchema, groupMessageSchema, mentionQuerySchema, messageEditSchema, messageRefSchema, messageSchema, pushSubscriptionSchema, reactSchema, respondSchema, userIdSchema, type ActionState } from "@/lib/validation";

const t = copy.social;
/** "@everyone" in a group message notifies every member; kept in mentionIds as this word. */
const EVERYONE = "everyone";
const EVERYONE_RE = /(^|\s)@everyone\b/i;
const displayName = (name: string | null) => (name ?? "").trim() || "An Authority member";

/** Both people must be active members and must not have blocked each other. */
async function assertCanReach(viewerId: string, otherId: string) {
  if (viewerId === otherId) throw new AccessError(copy.errors.forbidden);
  if (!(await isActiveMember(otherId)) || (await blockedEitherWay(viewerId, otherId))) throw new AccessError(t.unavailable);
}

function refresh(otherId?: string) {
  revalidatePath("/app", "layout");
  if (otherId) revalidatePath(`/app/members/${otherId}`);
}

/** Send a connection request, or accept theirs if they already asked. */
export async function connect(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("connect", { max: 40, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertPro();
    // Admins message any member directly; a connection would only leave the member a request to answer.
    if (viewer.isAdmin) return { message: t.adminNoConnect };
    const parsed = userIdSchema.safeParse({ userId: formData.get("userId") });
    if (!parsed.success) return { message: copy.errors.generic };
    const otherId = parsed.data.userId;
    await assertCanReach(viewer.user.id, otherId);

    const existing = await connectionBetween(viewer.user.id, otherId);
    const name = displayName(viewer.user.name);
    if (existing?.status === "ACCEPTED") return { ok: true };
    if (existing?.status === "PENDING" && existing.addresseeId === viewer.user.id) {
      // They asked first: connecting now accepts their request.
      await db.connection.update({ where: { id: existing.id }, data: { status: "ACCEPTED", respondedAt: new Date() } });
      await notify(otherId, { type: "connect.accepted", ...t.notice.accepted(name), link: `/app/members/${viewer.user.id}`, actorId: viewer.user.id });
    } else if (existing?.status === "PENDING") {
      return { ok: true };
    } else {
      // New request; a declined one can be asked again, by either side.
      if (existing) await db.connection.delete({ where: { id: existing.id } });
      await db.connection.create({ data: { requesterId: viewer.user.id, addresseeId: otherId } });
      await notify(otherId, { type: "connect.request", ...t.notice.request(name), link: "/app/members?tab=requests", actorId: viewer.user.id });
    }
    refresh(otherId);
    return { ok: true };
  });
}

/** Accept or decline a request someone sent the viewer. */
export async function respond(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("connect", { max: 60, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertPro();
    const parsed = respondSchema.safeParse({ connectionId: formData.get("connectionId"), decision: formData.get("decision") });
    if (!parsed.success) return { message: copy.errors.generic };
    const c = await db.connection.findUnique({ where: { id: parsed.data.connectionId } });
    if (!c || c.addresseeId !== viewer.user.id || c.status !== "PENDING") return { ok: true };

    const accept = parsed.data.decision === "accept";
    // A request from the Authority team can be accepted too (admins aren't members, so the member check would refuse it).
    const fromTeam = (await db.user.count({ where: { id: c.requesterId, ...adminUserWhere() } })) > 0;
    if (accept && !fromTeam) await assertCanReach(viewer.user.id, c.requesterId);
    await db.connection.update({ where: { id: c.id }, data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date() } });
    // A decline is silent, as on most networks; an accept tells them.
    if (accept) {
      await notify(c.requesterId, {
        type: "connect.accepted",
        ...t.notice.accepted(displayName(viewer.user.name)),
        link: fromTeam ? `/app/messages/${viewer.user.id}` : `/app/members/${viewer.user.id}`,
        actorId: viewer.user.id,
      });
    }
    refresh(c.requesterId);
    return { ok: true };
  });
}

/** Withdraw a request the viewer sent, or remove a connection. Messages already sent stay. */
export async function disconnect(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("connect", { max: 60, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    const parsed = userIdSchema.safeParse({ userId: formData.get("userId") });
    if (!parsed.success) return { message: copy.errors.generic };
    const c = await connectionBetween(viewer.user.id, parsed.data.userId);
    if (c && (c.status === "ACCEPTED" || c.requesterId === viewer.user.id)) await db.connection.delete({ where: { id: c.id } });
    refresh(parsed.data.userId);
    return { ok: true };
  });
}

/** A member or an admin: the people who can send private messages. */
async function assertMessenger() {
  const viewer = await assertViewer();
  if (viewer.isAdmin) return viewer;
  return assertPro();
}

/**
 * Send a private message. Members message their connections, and reply to an admin who wrote
 * to them; admins message any active member without connecting.
 */
export async function sendMessage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("message", { max: 120, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await assertMessenger();
    const parsed = messageSchema.safeParse({ to: formData.get("to"), body: formData.get("body") ?? "", replyTo: formData.get("replyTo") });
    if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? copy.errors.generic };
    const { to, body } = parsed.data;
    await assertCanMessage(viewer, to);
    // An optional photo, re-encoded so no EXIF or GPS is kept.
    const photo = await readPhoto(formData);
    if (photo && "error" in photo) return { message: photo.error };
    if (!body && !photo) return { message: t.writeFirst };
    // A reply must answer a message in this same conversation; anything else is dropped.
    const replyTo = parsed.data.replyTo
      ? await db.message.findFirst({
          where: { id: parsed.data.replyTo, OR: [{ senderId: viewer.user.id, recipientId: to }, { senderId: to, recipientId: viewer.user.id }], ...sinceWhere(visibleSince(viewer)) },
          select: { id: true },
        })
      : null;

    await db.message.create({ data: { senderId: viewer.user.id, recipientId: to, body, replyToId: replyTo?.id ?? null, ...(photo ? { photo: { create: photo } } : {}) } });
    await noticeOfMessage(viewer.user, to, { body, photo: !!photo });
    revalidatePath(`/app/messages/${to}`);
    revalidatePath("/app/messages");
    return { ok: true };
  });
}

/** Throws unless the viewer may send a private message to this person (see sendMessage). */
async function assertCanMessage(viewer: Awaited<ReturnType<typeof assertMessenger>>, to: string) {
  if (to === viewer.user.id) throw new AccessError(copy.errors.forbidden);
  if (viewer.isAdmin) {
    if (!(await isActiveMember(to))) throw new AccessError(t.unavailable);
  } else if (!(await adminHasWritten(to, viewer.user.id))) {
    await assertCanReach(viewer.user.id, to);
    if (!(await areConnected(viewer.user.id, to))) throw new AccessError(t.connectFirst);
  }
}

/**
 * Every message reaches the other person's phone, showing who wrote and what (or "📷 Photo").
 * The in-app list keeps one unread "sent you a message" per conversation, not one per message.
 */
async function noticeOfMessage(from: { id: string; name: string | null; image: string | null; photoUpdatedAt: Date | null }, to: string, message: { body: string; photo: boolean; forwarded?: boolean }) {
  const text = message.body ? previewOf(message.body) : message.photo ? t.notice.photo : "";
  const n = {
    type: "message" as const,
    ...t.notice.message(displayName(from.name)),
    preview: message.forwarded ? `${t.forwarded}: ${text}` : text,
    link: `/app/messages/${from.id}`,
    actorId: from.id,
    icon: notificationPhoto(from),
  };
  const already = await db.notification.findFirst({ where: { userId: to, actorId: from.id, type: "message", readAt: null } });
  if (!already) return notify(to, n);
  await db.notification.update({ where: { id: already.id }, data: { createdAt: new Date() } });
  await pushTo(to, n);
}

/** The ids sent in the composer's hidden "mentions" field (a JSON list), or none. */
function readMentions(formData: FormData) {
  try {
    const v = JSON.parse(String(formData.get("mentions") ?? "[]"));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/**
 * Post in the members' group chat. Every active member can read it. A post can answer another
 * (replyTo) and @mention members: each one named in the text is notified, and so is the author
 * of the message it answers.
 */
export async function sendGroupMessage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("group", { max: 60, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await assertPro();
    const me = viewer.user.id;
    const parsed = groupMessageSchema.safeParse({ body: formData.get("body") ?? "", replyTo: formData.get("replyTo"), mentions: readMentions(formData) });
    if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? copy.errors.generic };
    const { body } = parsed.data;
    const photo = await readPhoto(formData);
    if (photo && "error" in photo) return { message: photo.error };
    if (!body && !photo) return { message: t.writeFirst };

    const hidden = await blockedIds(me);
    const [replyTo, named] = await Promise.all([
      parsed.data.replyTo
        ? db.groupMessage.findFirst({
            where: { id: parsed.data.replyTo, kind: "message", removedAt: null, userId: { notIn: hidden }, ...sinceWhere(visibleSince(viewer)) },
            select: { id: true, userId: true },
          })
        : null,
      parsed.data.mentions.length
        ? db.user.findMany({ where: { id: { in: parsed.data.mentions, notIn: [me, ...hidden] }, ...activeMemberWhere() }, select: { id: true, name: true } })
        : [],
    ]);
    // Only people whose @name is still in the text count as mentioned.
    const mentioned = named.filter((u) => u.name?.trim() && body.includes(`@${u.name.trim()}`)).map((u) => u.id);
    // @everyone notifies every member, so each member can use it once a day.
    const everyone = EVERYONE_RE.test(body);
    if (everyone) {
      const used = await db.groupMessage.count({ where: { userId: me, mentionIds: { has: EVERYONE }, createdAt: { gt: new Date(Date.now() - 86_400_000) } } });
      if (used) return { message: t.everyoneLimit };
    }

    const now = new Date();
    const [created] = await db.$transaction([
      db.groupMessage.create({
        data: { userId: me, body, createdAt: now, replyToId: replyTo?.id ?? null, mentionIds: everyone ? [EVERYONE, ...mentioned] : mentioned, ...(photo ? { photo: { create: photo } } : {}) },
        select: { id: true },
      }),
      db.user.update({ where: { id: me }, data: { groupReadAt: now } }),
    ]);

    const name = displayName(viewer.user.name);
    const link = `/app/messages/group#m-${created.id}`;
    // On the phone: "Asha mentioned you" over the message itself.
    const preview = body ? previewOf(body) : photo ? t.notice.photo : undefined;
    const icon = notificationPhoto(viewer.user);
    // With @everyone, every other active member (not blocked either way) hears about it once.
    const all = everyone ? (await db.user.findMany({ where: { ...activeMemberWhere(), id: { notIn: [me, ...hidden] } }, select: { id: true } })).map((u) => u.id) : [];
    const told = new Set([...mentioned, ...all]);
    const repliedTo = replyTo && replyTo.userId !== me && !told.has(replyTo.userId) ? replyTo.userId : null;
    await Promise.all([
      ...mentioned.map((id) => notify(id, { type: "mention", ...t.notice.mention(name), preview, icon, link, actorId: me })),
      ...all.filter((id) => !mentioned.includes(id)).map((id) => notify(id, { type: "mention", ...t.notice.mentionEveryone(name), preview, icon, link, actorId: me })),
      ...(repliedTo ? [notify(repliedTo, { type: "group.reply", ...t.notice.groupReply(name), preview, icon, link, actorId: me })] : []),
    ]);
    // Everyone else in the group hears about every message, like a group chat on the phone. The
    // in-app list keeps one unread "wrote in the members' group" per writer; each message still
    // reaches the phone. Runs after the response, so sending stays quick.
    const alreadyTold = new Set([...told, ...(repliedTo ? [repliedTo] : [])]);
    after(async () => {
      const rest = await db.user.findMany({ where: { ...activeMemberWhere(), id: { notIn: [me, ...hidden, ...alreadyTold] } }, select: { id: true } });
      const n = { type: "group.message" as const, ...t.notice.groupMessage(name), preview, icon, link, actorId: me };
      for (const { id } of rest) {
        try {
          const unread = await db.notification.findFirst({ where: { userId: id, actorId: me, type: "group.message", readAt: null }, select: { id: true } });
          if (unread) {
            await db.notification.update({ where: { id: unread.id }, data: { createdAt: new Date(), link } });
            await pushTo(id, n);
          } else await notify(id, n);
        } catch (err) {
          console.error("[group] notify", err);
        }
      }
    });
    revalidatePath("/app/messages", "layout");
    return { ok: true };
  });
}

/** Members to suggest after "@" in the group composer: active members whose name matches. */
export async function mentionSuggestions(query: string): Promise<{ id: string; name: string; image: string | null }[]> {
  const viewer = await assertPro().catch(() => null);
  const parsed = mentionQuerySchema.safeParse(query);
  if (!viewer || !parsed.success) return [];
  // "@e", "@every"…: @everyone comes first.
  const all = EVERYONE.startsWith(parsed.data.toLowerCase()) ? [{ id: EVERYONE, name: EVERYONE, image: null }] : [];
  const hidden = await blockedIds(viewer.user.id);
  const users = await db.user.findMany({
    where: { ...activeMemberWhere(), id: { notIn: [viewer.user.id, ...hidden] }, name: { contains: parsed.data, mode: "insensitive" } },
    select: { id: true, name: true, image: true, photoUpdatedAt: true },
    orderBy: { name: "asc" },
    take: 6,
  });
  return [...all, ...users.filter((u) => u.name?.trim()).map((u) => ({ id: u.id, name: u.name!.trim(), image: photoUrl(u) }))].slice(0, 6);
}

/**
 * A message the viewer can see, private or in the group, with its photo's bytes (for Forward).
 * Private: they sent or received it. Group: they're a member, it isn't removed, and its author
 * hasn't blocked them or been blocked. Either way, not from before their current membership.
 */
async function visibleMessage(kind: "dm" | "group", messageId: string, viewer: Awaited<ReturnType<typeof assertViewer>>) {
  const me = viewer.user.id;
  const since = visibleSince(viewer);
  if (kind === "dm") {
    const m = await db.message.findUnique({ where: { id: messageId }, include: { photo: true } });
    if (!m || (m.senderId !== me && m.recipientId !== me) || (since && m.createdAt < since)) throw new AccessError(t.messageGone);
    const other = m.senderId === me ? m.recipientId : m.senderId;
    if (!viewer.isAdmin && (await blockedEitherWay(me, other))) throw new AccessError(t.messageGone);
    return { id: m.id, body: m.body, photo: m.photo, other };
  }
  if (viewer.plan !== "PRO") throw new AccessError(copy.errors.forbidden);
  const m = await db.groupMessage.findUnique({ where: { id: messageId }, include: { photo: true } });
  if (!m || m.kind !== "message" || m.removedAt || (since && m.createdAt < since) || (await blockedIds(me)).includes(m.userId)) throw new AccessError(t.messageGone);
  return { id: m.id, body: m.body, photo: m.photo, other: null };
}

/** React to a message with an emoji. The same emoji again takes the reaction away; another replaces it. */
export async function reactToMessage(input: { kind: "dm" | "group"; messageId: string; emoji: string }): Promise<ActionState> {
  return runAction("message-react", { max: 120, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await assertMessenger();
    const parsed = reactSchema.safeParse(input);
    if (!parsed.success) return { message: copy.errors.generic };
    const { kind, messageId, emoji } = parsed.data;
    const m = await visibleMessage(kind, messageId, viewer);
    const me = viewer.user.id;
    if (kind === "dm") {
      const where = { messageId_userId: { messageId: m.id, userId: me } };
      const had = await db.messageReaction.findUnique({ where });
      if (had?.emoji === emoji) await db.messageReaction.delete({ where });
      else await db.messageReaction.upsert({ where, create: { messageId: m.id, userId: me, emoji }, update: { emoji, createdAt: new Date() } });
    } else {
      const where = { groupMessageId_userId: { groupMessageId: m.id, userId: me } };
      const had = await db.groupMessageReaction.findUnique({ where });
      if (had?.emoji === emoji) await db.groupMessageReaction.delete({ where });
      else await db.groupMessageReaction.upsert({ where, create: { groupMessageId: m.id, userId: me, emoji }, update: { emoji, createdAt: new Date() } });
    }
    refreshMessages(kind, m.other);
    return { ok: true };
  });
}

/** Where the viewer can forward a message: their conversations, and the group for members. */
export async function forwardTargets(): Promise<{ group: boolean; people: { id: string; name: string; image: string | null }[] }> {
  const viewer = await assertMessenger().catch(() => null);
  if (!viewer) return { group: false, people: [] };
  const me = viewer.user.id;
  const select = { id: true, name: true, image: true, photoUpdatedAt: true } as const;
  let users: { id: string; name: string | null; image: string | null; photoUpdatedAt: Date | null }[];
  if (viewer.isAdmin) {
    // Admins: the members they've been talking with lately.
    const recent = await db.message.findMany({
      where: { OR: [{ senderId: me }, { recipientId: me }] },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: { senderId: true, recipientId: true },
    });
    const ids = [...new Set(recent.map((r) => (r.senderId === me ? r.recipientId : r.senderId)))].slice(0, 40);
    users = await db.user.findMany({ where: { id: { in: ids }, ...activeMemberWhere() }, select });
  } else {
    const [hidden, links, admins] = await Promise.all([
      blockedIds(me),
      db.connection.findMany({ where: { status: "ACCEPTED", OR: [{ requesterId: me }, { addresseeId: me }] }, select: { requesterId: true, addresseeId: true } }),
      adminsWhoWrote(me, visibleSince(viewer)),
    ]);
    const ids = links.map((c) => (c.requesterId === me ? c.addresseeId : c.requesterId)).filter((id) => !hidden.includes(id));
    const [members, team] = await Promise.all([
      db.user.findMany({ where: { id: { in: ids }, ...activeMemberWhere() }, select }),
      admins.length ? db.user.findMany({ where: { id: { in: admins }, ...adminUserWhere() }, select }) : [],
    ]);
    users = [...team, ...members];
  }
  const people = users.map((u) => ({ id: u.id, name: displayName(u.name), image: photoUrl(u) })).sort((a, b) => a.name.localeCompare(b.name));
  return { group: viewer.plan === "PRO", people };
}

/** Send a copy of a message (text and photo) to someone else, or to the group, marked "Forwarded". */
export async function forwardMessage(input: { kind: "dm" | "group"; messageId: string; to: string }): Promise<ActionState> {
  return runAction("message", { max: 120, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await assertMessenger();
    const parsed = forwardSchema.safeParse(input);
    if (!parsed.success) return { message: copy.errors.generic };
    const { kind, messageId, to } = parsed.data;
    const m = await visibleMessage(kind, messageId, viewer);
    const photo = m.photo ? { create: { data: m.photo.data, dataSmall: m.photo.dataSmall, width: m.photo.width, height: m.photo.height } } : undefined;

    if (to === "group") {
      if (viewer.plan !== "PRO") throw new AccessError(copy.errors.forbidden);
      const now = new Date();
      await db.$transaction([
        db.groupMessage.create({ data: { userId: viewer.user.id, body: m.body, forwarded: true, createdAt: now, ...(photo ? { photo } : {}) } }),
        db.user.update({ where: { id: viewer.user.id }, data: { groupReadAt: now } }),
      ]);
      revalidatePath("/app/messages", "layout");
      return { ok: true };
    }

    await assertCanMessage(viewer, to);
    await db.message.create({ data: { senderId: viewer.user.id, recipientId: to, body: m.body, forwarded: true, ...(photo ? { photo } : {}) } });
    await noticeOfMessage(viewer.user, to, { body: m.body, photo: !!m.photo, forwarded: true });
    revalidatePath(`/app/messages/${to}`);
    revalidatePath("/app/messages");
    return { ok: true };
  });
}

/** Remove a group message: members their own, admins any. The row stays, marked removed. */
export async function removeGroupMessage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("group", { max: 60, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    const parsed = groupMessageIdSchema.safeParse({ messageId: formData.get("messageId") });
    if (!parsed.success) return { message: copy.errors.generic };
    const m = await db.groupMessage.findUnique({ where: { id: parsed.data.messageId } });
    if (!m || m.removedAt) return { ok: true };
    const since = visibleSince(viewer);
    if (since && m.createdAt < since && !viewer.isAdmin) throw new AccessError(copy.errors.forbidden);
    const own = m.userId === viewer.user.id && m.kind === "message" && viewer.plan === "PRO";
    if (!own && !viewer.isAdmin) throw new AccessError(copy.errors.forbidden);
    await db.groupMessage.update({ where: { id: m.id }, data: { removedAt: new Date() } });
    if (!own) await audit(db, { actorId: viewer.user.id, action: "group.remove_message", targetType: "group_message", targetId: m.id, details: { authorId: m.userId } });
    revalidatePath("/app/messages", "layout");
    return { ok: true };
  });
}

/** The viewer's own message, private or in the group, or an error. */
async function ownMessage(kind: "dm" | "group", messageId: string, userId: string, since: Date | null) {
  const m =
    kind === "dm"
      ? await db.message.findUnique({ where: { id: messageId } }).then((r) => r && { ...r, authorId: r.senderId, removed: false, other: r.recipientId })
      : await db.groupMessage
          .findUnique({ where: { id: messageId } })
          .then((r) => r && r.kind === "message" && { ...r, authorId: r.userId, removed: !!r.removedAt, other: null });
  // A message from before the member's current membership is hidden from them, so it can't be changed either.
  if (!m || m.authorId !== userId || m.removed || (since && m.createdAt < since)) throw new AccessError(t.messageGone);
  return m;
}

function refreshMessages(kind: "dm" | "group", otherId: string | null) {
  revalidatePath("/app/messages");
  revalidatePath(kind === "group" ? "/app/messages/group" : `/app/messages/${otherId}`);
}

/** Edit a message you sent, within MESSAGE_EDIT_MINUTES of sending it. */
export async function editMessage(input: { kind: "dm" | "group"; messageId: string; body: string }): Promise<ActionState> {
  return runAction("message-edit", { max: 60, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await assertMessenger();
    const parsed = messageEditSchema.safeParse(input);
    if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? copy.errors.generic };
    const { kind, messageId, body } = parsed.data;
    const m = await ownMessage(kind, messageId, viewer.user.id, visibleSince(viewer));
    if (Date.now() - m.createdAt.getTime() > MESSAGE_EDIT_MINUTES * 60_000) return { message: t.editExpired };
    if (m.body === body) return { ok: true };

    const data = { body, editedAt: new Date() };
    if (kind === "dm") await db.message.update({ where: { id: m.id }, data });
    else await db.groupMessage.update({ where: { id: m.id }, data });
    refreshMessages(kind, m.other);
    return { ok: true };
  });
}

/** Unsend a message you sent: it is deleted for everyone, at any time. */
export async function unsendMessage(input: { kind: "dm" | "group"; messageId: string }): Promise<ActionState> {
  return runAction("message-edit", { max: 60, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    const parsed = messageRefSchema.safeParse(input);
    if (!parsed.success) return { message: copy.errors.generic };
    const { kind, messageId } = parsed.data;
    const m = await ownMessage(kind, messageId, viewer.user.id, visibleSince(viewer));

    if (kind === "group") {
      await db.groupMessage.delete({ where: { id: m.id } });
    } else {
      await db.message.delete({ where: { id: m.id } });
      // If nothing unread from the viewer is left, take back the "sent you a message" notice too.
      const stillUnread = await db.message.count({ where: { senderId: viewer.user.id, recipientId: m.other!, readAt: null } });
      if (!stillUnread) await db.notification.deleteMany({ where: { userId: m.other!, actorId: viewer.user.id, type: "message", readAt: null } });
    }
    refreshMessages(kind, m.other);
    return { ok: true };
  });
}

/** Marks every notification read (when the notifications screen opens). */
export async function markNotificationsRead() {
  const viewer = await assertViewer();
  await db.notification.updateMany({ where: { userId: viewer.user.id, readAt: null }, data: { readAt: new Date() } });
}

/** Remembers this phone for push notifications. */
export async function savePushSubscription(raw: unknown): Promise<ActionState> {
  return runAction("push", { max: 20, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    const parsed = pushSubscriptionSchema.safeParse(raw);
    if (!parsed.success) return { message: copy.errors.generic };
    const { endpoint, keys } = parsed.data;
    await db.pushSubscription.upsert({
      where: { endpoint },
      create: { userId: viewer.user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth },
      update: { userId: viewer.user.id, p256dh: keys.p256dh, auth: keys.auth },
    });
    return { ok: true };
  });
}

/** Forgets this phone (notifications turned off). */
export async function removePushSubscription(endpoint: string): Promise<ActionState> {
  const viewer = await assertViewer();
  await db.pushSubscription.deleteMany({ where: { endpoint: String(endpoint).slice(0, 1000), userId: viewer.user.id } });
  return { ok: true };
}
