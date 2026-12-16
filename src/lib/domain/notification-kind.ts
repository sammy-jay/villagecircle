/**
 * NT1/NT3 notification categories: every notification event maps to one category, which gives the filter tab, the
 * coloured icon tile and the tag on the row. Pure, so the bell (client) and the page (server) group things the same way.
 */
import type { IconName } from "@/components/dc/icons";
import { ampm } from "./scheduling";

export type NoticeCategory = "scheduling" | "messages" | "tasks" | "recognition" | "updates" | "safety";

/** Tabs always shown, in this order; Updates and Safety only appear when there is something in them. */
export const MAIN_CATEGORIES: NoticeCategory[] = ["scheduling", "messages", "tasks", "recognition"];
export const ALL_CATEGORIES: NoticeCategory[] = [...MAIN_CATEGORIES, "updates", "safety"];

export const CATEGORY_LABEL: Record<NoticeCategory, string> = {
  scheduling: "Scheduling", messages: "Messages", tasks: "Tasks", recognition: "Recognition", updates: "Updates", safety: "Safety",
};

/**
 * Colours follow the tokens' meaning in globals.css: mint is calm and confirmed (the calendar), butter is "your turn"
 * (tasks), blush is thanks (recognition), clay is the one strong colour (safety), sand and plain cards stay quiet.
 */
export const CATEGORY_LOOK: Record<NoticeCategory, { tile: string; tag: string; icon: IconName }> = {
  scheduling: { tile: "bg-mint text-mint-ink", tag: "bg-mint text-mint-ink", icon: "calendar" },
  messages: { tile: "bg-sand text-ink", tag: "bg-sand text-bark", icon: "message" },
  tasks: { tile: "bg-butter text-butter-ink", tag: "bg-butter text-butter-ink", icon: "checklist" },
  recognition: { tile: "bg-blush text-blush-ink", tag: "bg-blush text-blush-ink", icon: "heart" },
  updates: { tile: "border border-line bg-card text-bark", tag: "border border-line text-stone", icon: "bell" },
  safety: { tile: "bg-clay text-clay-ink", tag: "bg-clay text-clay-ink", icon: "shield" },
};

// Whole event names (anchored), so "ask.authorized" (the guardian said yes) is not taken for "ask.authorize" (please answer).
const SAFETY = /^(incident\..*|mentor\.(suspended|disclosure)|account\.suspended|thread\.(flagged|blocked_contact))$/;
const SCHEDULING = /^(connection\..*|event\.(registered|new)|conversation\.ics|ask\.(guardian_approved_time|rebook))$/;
const MESSAGES = /^(thread\.message|help\.reply|broadcast\.announcement)$/;
const TASKS = /^(ask\.(authorize|approve|approve_mentor|approve_time|returned|window_at_risk|stepped_forward|released)|checkin\.due|review\.monthly|conversation\.(complete|close_out)|followup\.requested|mentor\.(reaffirm\..*|minors\.reminder|nudge|photo\.(rejected|removed))|team\.attention|ongoing\.question|help\.waiting)$/;
const RECOGNITION = /^(thanks\..*|conversation\.thanks|hours\.reached|resource\.published)$/;

export function noticeCategory(event: string): NoticeCategory {
  if (SAFETY.test(event)) return "safety";
  if (SCHEDULING.test(event)) return "scheduling";
  if (MESSAGES.test(event)) return "messages";
  if (TASKS.test(event)) return "tasks";
  if (RECOGNITION.test(event)) return "recognition";
  return "updates";
}

/** A closer icon than the category's when one exists; otherwise the category's. */
const ICON_FOR: [RegExp, IconName][] = [
  [/^connection\.reminder/, "clock"],
  [/^connection\.(missed|cancelled)/, "alert"],
  [/^(connection\.confirmed|ask\.(confirmed|authorized)|ongoing\.authorized)/, "check"],
  [/^(conversation\.(complete|close_out)|checkin\.due)/, "pencil"],
  [/^review\.monthly/, "target"],
  [/^ask\.(released|stepped_forward|mentor_found|mentor_changed)/, "users"],
  [/^hours\.reached/, "sparkle"],
  [/^resource\./, "book"],
  [/^data\./, "download"],
  [/^help\.reply/, "mail"],
  [/^broadcast\./, "bell"],
  [/^(event\.|volunteer\.)/, "calendar"],
];
export function noticeIcon(event: string): IconName {
  return ICON_FOR.find(([re]) => re.test(event))?.[1] ?? CATEGORY_LOOK[noticeCategory(event)].icon;
}

/**
 * Where a notification opens. Announcements open in Notifications under Messages (the full text shows there). Older
 * notifications were saved with "/", the public landing page, which looks like being signed out: those get no link,
 * so the caller's fallback for that role applies.
 */
export function noticeLink(event: string, link: string | null): string | null {
  if (event === "broadcast.announcement") return "/notifications?f=messages";
  return link === "/" ? null : link;
}

export type WhenGroup = "Today" | "This week" | "Earlier";
export const WHEN_GROUPS: WhenGroup[] = ["Today", "This week", "Earlier"];

const dayKey = (d: Date, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
/** Whole calendar days between two dates in a time zone (0 = same day). */
function daysApart(d: Date, now: Date, tz: string) {
  const [a, b] = [dayKey(d, tz), dayKey(now, tz)].map((k) => Date.parse(`${k}T00:00:00Z`));
  return Math.round((b! - a!) / 86400_000);
}

/** Today, the six days before it, then everything older. */
export function whenGroup(d: Date, now: Date, tz: string): WhenGroup {
  const n = daysApart(d, now, tz);
  return n <= 0 ? "Today" : n < 7 ? "This week" : "Earlier";
}

/** The time on the row: "10:24 am" today, "Yesterday", "Mon" this week, then "Nov 28" (with the year once it is not this year). */
export function noticeTime(d: Date, now: Date, tz: string) {
  const n = daysApart(d, now, tz);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: tz, ...o }).format(d);
  if (n <= 0) return ampm(f({ hour: "numeric", minute: "2-digit" }));
  if (n === 1) return "Yesterday";
  if (n < 7) return f({ weekday: "short" });
  const sameYear = f({ year: "numeric" }) === new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric" }).format(now);
  return f(sameYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
}

/** Group rows (already newest first) under Today / This week / Earlier, skipping empty groups. */
export function groupByWhen<T extends { at: Date }>(rows: T[], now: Date, tz: string): [WhenGroup, T[]][] {
  const out = new Map<WhenGroup, T[]>();
  for (const r of rows) { const g = whenGroup(r.at, now, tz); out.set(g, [...(out.get(g) ?? []), r]); }
  return WHEN_GROUPS.filter((g) => out.has(g)).map((g) => [g, out.get(g)!]);
}

/** Count per category, for the tab labels. Takes categories (from noticeCategory), not event names. */
export function countByCategory(cats: NoticeCategory[]): Record<NoticeCategory, number> {
  const c = Object.fromEntries(ALL_CATEGORIES.map((k) => [k, 0])) as Record<NoticeCategory, number>;
  for (const k of cats) c[k]++;
  return c;
}

/** Tabs to show: the four main ones always, the others only when something is in them. */
export const visibleCategories = (counts: Record<NoticeCategory, number>) => ALL_CATEGORIES.filter((k) => MAIN_CATEGORIES.includes(k) || counts[k] > 0);
