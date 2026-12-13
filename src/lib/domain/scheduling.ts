/** Scheduling rules for conversations (BRD §6, D14, EX1–EX4). Pure, so they can be tested without a database. */
export const OPENS_BEFORE_MIN = 10; // the link opens ten minutes early
export const MISSED_AFTER_MIN = 15; // someone waited fifteen minutes
export const MAX_OFFERS = 3;
export const MIN_LEAD_MIN = 60; // offered times must be at least an hour away
export const FREE_RESCHEDULES = 1; // "You can move a conversation once. After that the team steps in (R-MISS)."
export const STUCK_RESCHEDULE_MIN = 10; // EX4: if it cannot be fixed in 10 minutes we reschedule at no cost

export function validateOffers(times: Date[], now = new Date()): { ok: true; times: Date[] } | { ok: false; error: string } {
  const valid = times.filter((t) => !Number.isNaN(t.getTime()));
  if (valid.length === 0) return { ok: false, error: "Offer at least one time." };
  if (valid.length > MAX_OFFERS) return { ok: false, error: "Offer up to three times." };
  if (valid.some((t) => t.getTime() < now.getTime() + MIN_LEAD_MIN * 60_000)) return { ok: false, error: "Offered times must be at least an hour from now." };
  const uniq = [...new Map(valid.map((t) => [t.getTime(), t])).values()].sort((a, b) => a.getTime() - b.getTime());
  if (uniq.length !== valid.length) return { ok: false, error: "Each time must be different." };
  return { ok: true, times: uniq };
}
export const sameInstant = (a: Date, b: Date) => a.getTime() === b.getTime();
export const isOffered = (offered: Date[], t: Date) => offered.some((o) => sameInstant(o, t));

export const joinOpensAt = (start: Date) => new Date(start.getTime() - OPENS_BEFORE_MIN * 60_000);
export const callEndsAt = (start: Date, minutes: number) => new Date(start.getTime() + minutes * 60_000);
export type JoinState = "TOO_EARLY" | "OPEN" | "ENDED";
export function joinState(start: Date, minutes: number, now = new Date()): JoinState {
  if (now < joinOpensAt(start)) return "TOO_EARLY";
  return now > new Date(callEndsAt(start, minutes).getTime() + 30 * 60_000) ? "ENDED" : "OPEN";
}
export const minutesUntilOpen = (start: Date, now = new Date()) => Math.max(0, Math.ceil((joinOpensAt(start).getTime() - now.getTime()) / 60_000));

export type Attendance = "UNKNOWN" | "BOTH" | "PARTICIPANT_ABSENT" | "MENTOR_ABSENT" | "NEITHER";
/** Not blame, only a record: who was not in the room fifteen minutes after the start. */
export function attendanceAfterWait(start: Date, j: { mentor: Date | null; participant: Date | null }, now = new Date()): Attendance {
  if (now.getTime() < start.getTime() + MISSED_AFTER_MIN * 60_000) return j.mentor && j.participant ? "BOTH" : "UNKNOWN";
  if (j.mentor && j.participant) return "BOTH";
  if (!j.mentor && !j.participant) return "NEITHER";
  return j.mentor ? "PARTICIPANT_ABSENT" : "MENTOR_ABSENT";
}
export const canReschedule = (count: number) => count < FREE_RESCHEDULES; // beyond this, a team member steps in

export const APP_TZ = () => process.env.APP_TIMEZONE || "America/Chicago";
const tzName = (d: Date, tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "long" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? tz;
export const fmtDay = (d: Date, tz = APP_TZ()) => new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(d);
export const fmtDayShort = (d: Date, tz = APP_TZ()) => new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(d);
/**
 * Dates are US style everywhere ("Wednesday, December 9", "Dec 9, 2026") and times read "6:00 pm". Some ICU versions
 * put a narrow no-break space before AM/PM, so that is normalised too.
 */
export const ampm = (s: string) => s.replace(/[  ]/g, " ").replace(/ ([AP])M\b/g, (_m, x: string) => ` ${x.toLowerCase()}m`);
export const fmtTime = (d: Date, tz = APP_TZ()) => ampm(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(d));
export const fmtWhen = (d: Date, tz = APP_TZ()) => `${fmtDay(d, tz)}, ${fmtTime(d, tz)}`;
export const fmtRange = (d: Date, minutes: number, tz = APP_TZ()) => `${fmtTime(d, tz)} to ${fmtTime(callEndsAt(d, minutes), tz)}`;
export const tzLabel = (d = new Date(), tz = APP_TZ()) => tzName(d, tz).replace(" Standard Time", " time").replace(" Daylight Time", " time");
/** The short zone name after a time, e.g. "CST" in winter and "CDT" in summer for America/Chicago. */
export const tzAbbr = (d = new Date(), tz = APP_TZ()) => new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? "";
export const fmtDate = (d: Date) => new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short" }).format(d);

/** "2026-11-03T19:00" typed as a wall-clock time in `tz` (a datetime-local field) to the exact instant. */
export function zonedToUtc(local: string, tz: string = APP_TZ()): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local); if (!m) return new Date(NaN);
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
  const offset = (t: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!) - t;
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first));
}
