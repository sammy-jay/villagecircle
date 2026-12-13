import type { AskState } from "@prisma/client";
import { APP_TZ, zonedToUtc } from "./scheduling";

/**
 * A4 Reports & Insights: the pure parts (periods, changes, outcomes, months, takeaways).
 * The page shows counts. Names appear only in the two "needs action" lists, and only to team roles that may see people.
 */

export const RANGE_DAYS = [7, 30, 90, 365] as const;
export type RangeDays = (typeof RANGE_DAYS)[number];
export const RANGE_LABEL: Record<RangeDays, string> = { 7: "Last 7 days", 30: "Last 30 days", 90: "Last 90 days", 365: "Last 12 months" };
export const PRIOR_LABEL: Record<RangeDays, string> = { 7: "prior 7 days", 30: "prior 30 days", 90: "prior 90 days", 365: "prior 12 months" };
export const toRange = (v: unknown): RangeDays => (RANGE_DAYS as readonly number[]).includes(Number(v)) ? (Number(v) as RangeDays) : 30;

export const TABS = [["overview", "Platform overview"], ["mentors", "Mentor performance"], ["appointments", "Appointments"], ["content", "Content & resources"], ["people", "People & growth"]] as const;
export type Tab = (typeof TABS)[number][0];
export const toTab = (v: unknown): Tab => (TABS.some(([t]) => t === v) ? (v as Tab) : "overview");

const DAY = 86_400_000;
/** A mentor who joined less than this long ago is new, not inactive. */
export const NEW_MENTOR_GRACE_DAYS = 14;
/** One nudge a week is plenty. */
export const NUDGE_COOLDOWN_DAYS = 7;

export interface Period { since: Date; until: Date; prevSince: Date }
export const periodFor = (days: number, now = new Date()): Period => ({ since: new Date(now.getTime() - days * DAY), until: now, prevSince: new Date(now.getTime() - 2 * days * DAY) });

const md = (d: Date, tz: string, year = false) => new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}) }).format(d);
/** "Nov 12 – Dec 12", with the year on both ends when the range crosses one. */
export function rangeText(p: Pick<Period, "since" | "until">, tz = APP_TZ()) {
  const y = (d: Date) => new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric" }).format(d);
  const cross = y(p.since) !== y(p.until);
  return `${md(p.since, tz, cross)} – ${md(p.until, tz, cross)}`;
}

/** Whole-number percent change; null when there is nothing to compare with. */
export function pctChange(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 100);
}
export const rate = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : null);

export type Direction = "up" | "down" | "flat" | "new";
/** Whether the change is good news depends on the measure, so the caller says which way is good. */
export interface Delta { text: string; dir: Direction; good: boolean | null }
export function delta(cur: number, prev: number, upIsGood: boolean, priorLabel: string): Delta {
  const p = pctChange(cur, prev);
  if (p === null) return { text: `None in ${priorLabel}`, dir: "new", good: upIsGood };
  if (p === 0) return { text: `Same as ${priorLabel}`, dir: "flat", good: null };
  return { text: `${p > 0 ? "+" : "−"}${Math.abs(p)}% vs ${priorLabel}`, dir: p > 0 ? "up" : "down", good: p > 0 === upIsGood };
}
/** A change in a rate, in percentage points. */
export function ppDelta(cur: number | null, prev: number | null, upIsGood: boolean, priorLabel: string): Delta | null {
  if (cur === null || prev === null) return null;
  const d = Math.round((cur - prev) * 10) / 10;
  if (d === 0) return { text: `Same as ${priorLabel}`, dir: "flat", good: null };
  return { text: `${d > 0 ? "+" : "−"}${Math.abs(d)} pts vs ${priorLabel}`, dir: d > 0 ? "up" : "down", good: d > 0 === upIsGood };
}

/**
 * What became of a booked call, read from the Ask's history. Every booking leaves SCHEDULED exactly once:
 * held, missed (EX3 writes "Missed: …"), moved (a change request or the mentor's new times), or called off.
 */
export type Outcome = "COMPLETED" | "RESCHEDULED" | "MISSED" | "CANCELLED";
export const OUTCOMES: Outcome[] = ["COMPLETED", "RESCHEDULED", "CANCELLED", "MISSED"];
export const OUTCOME_LABEL: Record<Outcome, string> = { COMPLETED: "Completed", RESCHEDULED: "Rescheduled", CANCELLED: "Cancelled", MISSED: "Missed (no-show)" };
export function outcomeOf(c: { from: AskState | null; to: AskState; note: string | null }): Outcome | null {
  if (c.from !== "SCHEDULED") return null;
  if (c.to === "HELD" || c.to === "COMPLETE") return "COMPLETED";
  if (c.to === "CONNECTION_APPROVED") return c.note?.startsWith("Missed:") ? "MISSED" : "RESCHEDULED";
  return "CANCELLED";
}
/** Who did not join, from the EX3 note. */
export function missedBy(note: string | null): string {
  const a = note?.replace(/^Missed:\s*/, "");
  return a === "PARTICIPANT_ABSENT" ? "Participant did not join" : a === "MENTOR_ABSENT" ? "Mentor did not join" : a === "NEITHER" ? "Neither joined" : "Not held";
}

export interface Month { key: string; label: string; start: Date; end: Date }
/** The calendar months (in the app's time zone) that the range touches, never fewer than three. The last one runs to now. */
export function monthsFor(days: number, now = new Date(), tz = APP_TZ()): Month[] {
  const parts = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
  const cur = parts(now);
  const since = parts(new Date(now.getTime() - days * DAY));
  const span = (+cur.year! - +since.year!) * 12 + (+cur.month! - +since.month!) + 1;
  const n = Math.min(13, Math.max(3, span));
  const out: Month[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = new Date(Date.UTC(+cur.year!, +cur.month! - 1 - i, 1));
    const y = t.getUTCFullYear(), m = t.getUTCMonth() + 1;
    const next = new Date(Date.UTC(y, m, 1));
    const key = `${y}-${String(m).padStart(2, "0")}`;
    const start = zonedToUtc(`${key}-01T00:00`, tz);
    const end = i === 0 ? now : zonedToUtc(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-01T00:00`, tz);
    out.push({ key, label: new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", ...(n > 12 || (i === n - 1 && n > 6) ? { year: "2-digit" } : {}) }).format(t), start, end });
  }
  return out;
}
export const monthIndex = (months: Month[], d: Date) => months.findIndex((m) => d >= m.start && d < m.end);

export const daysSince = (d: Date, now = new Date()) => Math.max(0, Math.floor((now.getTime() - d.getTime()) / DAY));

/** The latest of several optional dates. */
export function latest(...ds: (Date | null | undefined)[]): Date | null {
  let best: Date | null = null;
  for (const d of ds) if (d && (!best || d > best)) best = d;
  return best;
}

/** Inactive: no activity in the period, and joined long enough ago that this is not just a new mentor finding their feet. */
export function isInactive(joinedAt: Date, activeInPeriod: boolean, periodEnd: Date) {
  if (activeInPeriod) return false;
  return periodEnd.getTime() - joinedAt.getTime() >= NEW_MENTOR_GRACE_DAYS * DAY;
}
export const canNudge = (lastNudge: Date | null, now = new Date()) => !lastNudge || now.getTime() - lastNudge.getTime() >= NUDGE_COOLDOWN_DAYS * DAY;

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export interface TakeawayInput {
  rangeLabel: string; priorLabel: string;
  newProfiles: number; newProfilesPrev: number;
  booked: number; completed: number; missed: number;
  noShow: number | null; noShowPrev: number | null;
  inactive: number; approvedMentors: number;
  articles: number; articlesPrev: number;
}
/** Short sentences for the team, written from the numbers. Good news first, then what needs a hand. */
export function takeaways(t: TakeawayInput): { text: string; tone: "good" | "watch" }[] {
  const out: { text: string; tone: "good" | "watch" }[] = [];
  const g = pctChange(t.newProfiles, t.newProfilesPrev);
  if (t.newProfiles > 0) out.push({ tone: g !== null && g < 0 ? "watch" : "good", text: g === null || g === 0 ? `${plural(t.newProfiles, "new profile")} in the ${t.rangeLabel.toLowerCase()}.` : `New profiles are ${g > 0 ? "up" : "down"} ${Math.abs(g)}% compared with the ${t.priorLabel} (${t.newProfiles.toLocaleString("en-US")}).` });
  else out.push({ tone: "watch", text: `No new profiles in the ${t.rangeLabel.toLowerCase()}.` });
  const ended = t.completed + t.missed;
  if (ended > 0) out.push({ tone: "good", text: `${Math.round((t.completed / ended) * 100)}% of calls that were due went ahead (${plural(t.completed, "call")} held).` });
  else if (t.booked > 0) out.push({ tone: "good", text: `${plural(t.booked, "call")} booked. None has reached its time yet.` });
  if (t.noShow !== null && t.noShowPrev !== null && t.noShow !== t.noShowPrev) out.push({ tone: t.noShow < t.noShowPrev ? "good" : "watch", text: `The no-show rate ${t.noShow < t.noShowPrev ? "improved" : "rose"} to ${t.noShow}% (from ${t.noShowPrev}%).` });
  else if (t.missed > 0) out.push({ tone: "watch", text: `${plural(t.missed, "call was", "calls were")} missed. Check in with both sides before rebooking.` });
  if (t.inactive > 0) out.push({ tone: "watch", text: `${plural(t.inactive, "mentor has", "mentors have")} had no activity in the period${t.approvedMentors ? ` (${Math.round((t.inactive / t.approvedMentors) * 100)}% of approved mentors)` : ""}. A friendly nudge helps.` });
  else if (t.approvedMentors > 0) out.push({ tone: "good", text: "Every approved mentor was active in the period." });
  const a = pctChange(t.articles, t.articlesPrev);
  if (t.articles > 0) out.push({ tone: "good", text: a === null || a <= 0 ? `${plural(t.articles, "new article")} published.` : `${plural(t.articles, "new article")} published, up ${a}% compared with the ${t.priorLabel}.` });
  else out.push({ tone: "watch", text: "No new articles were published. The library stays fresh with one or two a month." });
  return out;
}

/** "AB" from a name, for the initials circle. */
export const initials = (n: string) => n.replace(/^Dr\.? /, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
