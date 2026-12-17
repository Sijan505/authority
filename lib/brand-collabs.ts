import { z } from "zod";

/**
 * Brand collabs: work with brands that Authority posts for members (styling, shoots, modelling,
 * pop-ups). Members say they're interested; admins see who. Pure: shared by pages and actions.
 */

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
  notify: flag,
  removePhoto: flag,
});

/** A link a notification may open: a path inside this site, never another site. */
export const internalLink = (v: string) => /^\/(?!\/)[\w\-./?=&%#]*$/.test(v) && !v.includes("\\");

export const BROADCAST_AUDIENCES = ["all", "field", "member"] as const;
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number];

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
  })
  .superRefine((v, ctx) => {
    if (v.audience === "field" && !v.fieldId) ctx.addIssue({ code: "custom", path: ["fieldId"], message: "Choose a field." });
    if (v.audience === "member" && !v.targetId) ctx.addIssue({ code: "custom", path: ["targetId"], message: "Choose a member." });
  });

/** What the in-app list stores for a broadcast: the title, then the message. */
export const broadcastText = (title: string, text: string) => `${title}: ${text}`;
