import { z } from "zod";

/**
 * Brand collabs: work with brands that Authority posts for members (styling, shoots, modelling,
 * pop-ups). Members say they're interested; admins see who. Pure: shared by pages and actions.
 */

/** Gaas (food), Baas (stay), Kapas (fashion): each with its own colour. Full class names, so Tailwind keeps them. */
export const COLLAB_SECTIONS = {
  gaas: {
    name: "Gaas",
    sub: "Food",
    solid: "bg-[#9a4a1f] text-white",
    soft: "bg-[#f5e3d3] text-[#9a4a1f]",
    text: "text-[#9a4a1f]",
    ring: "shadow-[inset_0_0_0_2px_#9a4a1f]",
    cover: "bg-[radial-gradient(circle_at_80%_20%,#f0b65a_0,transparent_35%),linear-gradient(135deg,#5a2412,#9a4a1f_60%,#c9803a)]",
  },
  baas: {
    name: "Baas",
    sub: "Stay",
    solid: "bg-[#2f5566] text-white",
    soft: "bg-[#dbe7ec] text-[#2f5566]",
    text: "text-[#2f5566]",
    ring: "shadow-[inset_0_0_0_2px_#2f5566]",
    cover: "bg-[radial-gradient(circle_at_75%_25%,#d7c89e_0,transparent_30%),linear-gradient(135deg,#1c2e38,#2f5566_60%,#5f8a98)]",
  },
  kapas: {
    name: "Kapas",
    sub: "Fashion",
    solid: "bg-[#5d5a4f] text-white",
    soft: "bg-[#ebe7dc] text-[#5d5a4f]",
    text: "text-[#5d5a4f]",
    ring: "shadow-[inset_0_0_0_2px_#5d5a4f]",
    cover: "bg-[radial-gradient(circle_at_25%_20%,#f1e7d3_0,transparent_30%),linear-gradient(135deg,#2c2a24,#5d5a4f_60%,#9a9383)]",
  },
} as const;
export type CollabSection = keyof typeof COLLAB_SECTIONS;
export const collabSectionKeys = Object.keys(COLLAB_SECTIONS) as CollabSection[];
export const isCollabSection = (v: unknown): v is CollabSection => typeof v === "string" && v in COLLAB_SECTIONS;
export const sectionOf = (v: string): CollabSection => (isCollabSection(v) ? v : "gaas");

/** The "Label: value" lines an admin writes under the offer, as pairs (lines without a colon are skipped). */
export function parseFacts(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const i = line.indexOf(":");
      return i > 0 ? { label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() } : null;
    })
    .filter((f): f is { label: string; value: string } => !!f && !!f.label && !!f.value)
    .slice(0, 6);
}

export const COLLAB_CATEGORIES = {
  styling: { label: "Styling and managing styles", short: "Styling" },
  content: { label: "Content and photography", short: "Content" },
  modelling: { label: "Modelling and ambassadors", short: "Modelling" },
  events: { label: "Events and pop-ups", short: "Events" },
} as const;
export type CollabCategory = keyof typeof COLLAB_CATEGORIES;
export const collabCategoryKeys = Object.keys(COLLAB_CATEGORIES) as CollabCategory[];
export const isCollabCategory = (v: unknown): v is CollabCategory => typeof v === "string" && v in COLLAB_CATEGORIES;

/** Draft: only admins see it. Open: members see it and can say they're interested. Closed: listed, no new interest. */
export const COLLAB_STATUSES = ["draft", "open", "closed"] as const;
export type CollabStatus = (typeof COLLAB_STATUSES)[number];
export const isCollabStatus = (v: unknown): v is CollabStatus => typeof v === "string" && (COLLAB_STATUSES as readonly string[]).includes(v);

/** Where a collab is, as the admin portal shows it: past its deadline counts as closed. */
export function collabStage(c: { status: string; deadline: Date | null }, now = new Date()): CollabStatus {
  if (c.status === "draft") return "draft";
  return isCollabOpen(c, now) ? "open" : "closed";
}

/** Biggest photo the browser sends after resizing it (bytes). */
export const COLLAB_PHOTO_MAX_BYTES = 3_500_000;
export const COLLAB_PHOTO_EDGE = 1600;
export const NOTE_MAX = 300;

/** "2026-12-31" → the end of that day in Nepal. */
export const deadlineFromInput = (day: string) => new Date(`${day}T23:59:59+05:45`);
/** A deadline as the date input shows it (Nepal day). */
export const deadlineToInput = (d: Date | null) => (d ? d.toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" }) : "");
export const formatDeadline = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });

/** Open, and not past its deadline: members can still say they're interested. */
export const isCollabOpen = (c: { status: string; deadline: Date | null }, now = new Date()) => c.status === "open" && (!c.deadline || c.deadline >= now);

const flag = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const brandCollabSchema = z.object({
  id: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().trim().min(1).max(40).optional()),
  brand: z.string().trim().min(2, "Add the brand's name.").max(60, "Keep it under 60 characters."),
  title: z.string().trim().min(4, "Add a short title.").max(100, "Keep it under 100 characters."),
  details: z.string().trim().min(20, "Add a little more detail (20 characters or more).").max(2000, "Keep it under 2,000 characters."),
  category: z.enum(collabCategoryKeys as [CollabCategory, ...CollabCategory[]], { message: "Choose an option." }),
  section: z.enum(collabSectionKeys as [CollabSection, ...CollabSection[]], { message: "Choose Gaas, Baas or Kapas." }),
  subtitle: z.string().trim().max(80, "Keep it under 80 characters.").default(""),
  offer: z.string().trim().max(30, "Keep it under 30 characters.").default(""),
  offerNote: z.string().trim().max(80, "Keep it under 80 characters.").default(""),
  facts: z
    .string()
    .trim()
    .max(400, "Keep it under 400 characters.")
    .default("")
    .refine((v) => v.split(/\r?\n/).filter((l) => l.trim()).length <= 6, "Up to 6 lines."),
  city: z.string().trim().max(60, "Keep it under 60 characters.").default(""),
  deadline: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.")
      .refine((d) => !Number.isNaN(deadlineFromInput(d).getTime()), "Pick a date.")
      .optional(),
  ),
  status: z.enum(COLLAB_STATUSES).default("open"),
  audience: z.enum(["all", "listed"]).default("listed"),
  notify: flag,
  removePhoto: flag,
});

/** A link a notification may open: a path inside this site, never another site. */
export const internalLink = (v: string) => /^\/(?!\/)[\w\-./?=&%#]*$/.test(v) && !v.includes("\\");

/** Who sees a collab: every member, or only the members an admin listed (to check it before it goes public). */
export const COLLAB_AUDIENCES = { all: "All members", listed: "Only listed members" } as const;
export type CollabAudience = keyof typeof COLLAB_AUDIENCES;
export const MAX_LISTED = 300;

export const BROADCAST_AUDIENCES = ["all", "field", "member", "expiring"] as const;
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number];

/** "Membership ending soon": members whose membership ends within this many days. */
export const EXPIRING_WINDOWS = [3, 7, 14, 30] as const;

/** Words in a message that each member gets filled in with their own: {left} ("in 3 days") and {date} ("24 Dec"). */
const PLACEHOLDER = /\{(left|date)\}/g;
export const hasPlaceholders = (s: string) => /\{(left|date)\}/.test(s);

/**
 * A message with {left} and {date} filled in for one member whose membership ends at `endsAt`:
 * "today", "tomorrow" or "in N days" (whole days, Nepal time), and the day as "24 Dec".
 */
export function fillRenewal(text: string, endsAt: Date, now = new Date()) {
  const NPT = (5 * 60 + 45) * 60_000;
  const day = (d: Date) => Math.floor((d.getTime() + NPT) / 86_400_000);
  const n = Math.max(0, day(endsAt) - day(now));
  const left = n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
  const date = endsAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kathmandu" });
  return text.replace(PLACEHOLDER, (_, k: string) => (k === "left" ? left : date));
}

export const broadcastSchema = z
  .object({
    title: z.string().trim().min(2, "Add a title.").max(60, "Keep the title under 60 characters."),
    text: z.string().trim().min(2, "Write the message.").max(200, "Keep the message under 200 characters."),
    link: z.preprocess(
      (v) => (typeof v === "string" && v.trim() ? v.trim() : "/app/notifications"),
      z.string().max(200).refine(internalLink, "Use a page of this site, starting with /."),
    ),
    audience: z.enum(BROADCAST_AUDIENCES),
    fieldId: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().trim().max(40).optional()),
    targetId: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().trim().max(40).optional()),
    days: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int().optional()),
  })
  .superRefine((v, ctx) => {
    if (v.audience === "field" && !v.fieldId) ctx.addIssue({ code: "custom", path: ["fieldId"], message: "Choose a field." });
    if (v.audience === "member" && !v.targetId) ctx.addIssue({ code: "custom", path: ["targetId"], message: "Choose a member." });
    if (v.audience === "expiring" && !(EXPIRING_WINDOWS as readonly number[]).includes(v.days ?? -1))
      ctx.addIssue({ code: "custom", path: ["days"], message: "Choose when their membership ends." });
    if (v.audience !== "expiring")
      for (const k of ["title", "text"] as const)
        if (hasPlaceholders(v[k])) ctx.addIssue({ code: "custom", path: [k], message: "{left} and {date} work only for “Membership ending soon”." });
  });

/** What the in-app list stores for a broadcast: the title, then the message. */
export const broadcastText = (title: string, text: string) => `${title}: ${text}`;
