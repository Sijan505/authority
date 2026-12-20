import "server-only";
import { randomInt } from "node:crypto";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import type { EventKindKey } from "@/lib/events";
import { siteUrl } from "@/lib/site-url";

// Event tickets: one per member (or admin) per event, with a unique code such as
// AUTH-DIN-7K3P-QX9M. The QR opens the public ticket page (app/ticket/[code]): status, the partner
// venue and a thank-you, for staff at the door; a signed-in admin checks it in there, once.

// No 0/O, 1/I/L: easy to read out and type at the door.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const KIND_CODE: Record<EventKindKey, string> = { DINNER: "DIN", LAUNCH: "LAU", MEETUP: "MEE" };
const part = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const newCode = (kind: EventKindKey) => `AUTH-${KIND_CODE[kind]}-${part()}-${part()}`;

/** Upper-cases and tidies a typed code ("auth din 7k3p qx9m" → "AUTH-DIN-7K3P-QX9M"). */
export function normalizeTicketCode(raw: string) {
  const flat = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = /^AUTH([A-Z]{3})([A-Z0-9]{4})([A-Z0-9]{4})$/.exec(flat);
  return m ? `AUTH-${m[1]}-${m[2]}-${m[3]}` : raw.trim().toUpperCase();
}

/** Gives each of these people a ticket for the event, if they don't have one yet. */
export async function issueTickets(eventId: string, kind: EventKindKey, userIds: string[]) {
  if (!userIds.length) return;
  await db.eventTicket.createMany({ data: userIds.map((userId) => ({ eventId, userId, code: newCode(kind) })), skipDuplicates: true });
}

/** This person's ticket for the event, made now if they have none (e.g. they joined after it was announced). */
export async function ensureTicket(eventId: string, kind: EventKindKey, userId: string) {
  const found = await db.eventTicket.findUnique({ where: { eventId_userId: { eventId, userId } } });
  if (found) return found;
  // A clash of random codes is near impossible; try again if it ever happens.
  for (let i = 0; i < 3; i++) {
    try {
      return await db.eventTicket.create({ data: { eventId, userId, code: newCode(kind) } });
    } catch {
      const again = await db.eventTicket.findUnique({ where: { eventId_userId: { eventId, userId } } });
      if (again) return again;
    }
  }
  throw new Error("Could not make a ticket.");
}

/** Where a ticket's QR leads: its public ticket page. */
export const checkInUrl = (code: string) => `${siteUrl()}/ticket/${encodeURIComponent(code)}`;

/** The link to a member's ticket in the app. */
export const ticketUrl = (eventId: string) => `${siteUrl()}/app/events/${eventId}/ticket`;

/** The ticket's QR as an inline SVG, in the theme's deep brown. */
export function ticketQrSvg(code: string) {
  return QRCode.toString(checkInUrl(code), { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#2e1209", light: "#0000" } });
}
