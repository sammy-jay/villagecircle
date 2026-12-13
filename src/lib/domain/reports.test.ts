import { describe, expect, it } from "vitest";
import { canNudge, delta, isInactive, latest, missedBy, monthIndex, monthsFor, outcomeOf, pctChange, periodFor, ppDelta, rangeText, rate, takeaways, toRange, toTab } from "./reports";

const TZ = "America/Chicago";
const at = (s: string) => new Date(s);

describe("reports: periods and changes", () => {
  it("defaults bad input to 30 days and the overview tab", () => {
    expect(toRange("90")).toBe(90);
    expect(toRange("45")).toBe(30);
    expect(toRange(undefined)).toBe(30);
    expect(toTab("mentors")).toBe("mentors");
    expect(toTab("nope")).toBe("overview");
  });
  it("puts the prior period right before the current one", () => {
    const p = periodFor(30, at("2026-12-12T18:00:00Z"));
    expect(p.since.toISOString()).toBe("2026-11-12T18:00:00.000Z");
    expect(p.prevSince.toISOString()).toBe("2026-10-13T18:00:00.000Z");
  });
  it("writes the range in US dates, with years only across a new year", () => {
    expect(rangeText({ since: at("2026-11-12T18:00:00Z"), until: at("2026-12-12T18:00:00Z") }, TZ)).toBe("Nov 12 – Dec 12");
    expect(rangeText({ since: at("2025-12-20T18:00:00Z"), until: at("2026-01-19T18:00:00Z") }, TZ)).toBe("Dec 20, 2025 – Jan 19, 2026");
  });
  it("computes changes and says which way is good", () => {
    expect(pctChange(12, 10)).toBe(20);
    expect(pctChange(0, 0)).toBe(0);
    expect(pctChange(3, 0)).toBeNull();
    expect(delta(12, 10, true, "prior 30 days")).toEqual({ text: "+20% vs prior 30 days", dir: "up", good: true });
    expect(delta(8, 10, false, "x")).toEqual({ text: "−20% vs x", dir: "down", good: true });
    expect(delta(3, 0, true, "x").dir).toBe("new");
    expect(delta(5, 5, true, "x").good).toBeNull();
    expect(rate(1, 3)).toBe(33.3);
    expect(rate(1, 0)).toBeNull();
    expect(ppDelta(9.5, 12, false, "x")).toEqual({ text: "−2.5 pts vs x", dir: "down", good: true });
    expect(ppDelta(null, 12, false, "x")).toBeNull();
  });
});

describe("reports: what became of a booked call", () => {
  it("reads the outcome from the Ask's history", () => {
    expect(outcomeOf({ from: "SCHEDULED", to: "HELD", note: null })).toBe("COMPLETED");
    expect(outcomeOf({ from: "SCHEDULED", to: "CONNECTION_APPROVED", note: "Missed: PARTICIPANT_ABSENT" })).toBe("MISSED");
    expect(outcomeOf({ from: "SCHEDULED", to: "CONNECTION_APPROVED", note: "Participant asked to move" })).toBe("RESCHEDULED");
    expect(outcomeOf({ from: "SCHEDULED", to: "CONNECTION_APPROVED", note: null })).toBe("RESCHEDULED");
    expect(outcomeOf({ from: "SCHEDULED", to: "WITHDRAWN", note: "Cancelled the conversation" })).toBe("CANCELLED");
    expect(outcomeOf({ from: "CONNECTION_APPROVED", to: "SCHEDULED", note: null })).toBeNull();
  });
  it("says who did not join", () => {
    expect(missedBy("Missed: MENTOR_ABSENT")).toBe("Mentor did not join");
    expect(missedBy("Missed: PARTICIPANT_ABSENT")).toBe("Participant did not join");
    expect(missedBy("Missed: NEITHER")).toBe("Neither joined");
  });
});

describe("reports: months", () => {
  it("covers at least three months, in the app's time zone, ending now", () => {
    const now = at("2026-12-12T18:00:00Z");
    const ms = monthsFor(30, now, TZ);
    expect(ms.map((m) => m.label)).toEqual(["Oct", "Nov", "Dec"]);
    expect(ms[2]!.start.toISOString()).toBe("2026-12-01T06:00:00.000Z");
    expect(ms[2]!.end).toBe(now);
    expect(monthIndex(ms, at("2026-11-30T23:00:00Z"))).toBe(1); // still Nov 30 in Chicago
    expect(monthIndex(ms, at("2026-12-01T07:00:00Z"))).toBe(2);
    expect(monthIndex(ms, at("2026-01-01T00:00:00Z"))).toBe(-1);
  });
  it("covers the year for a 12-month range", () => {
    expect(monthsFor(365, at("2026-12-12T18:00:00Z"), TZ)).toHaveLength(13);
  });
});

describe("reports: mentors", () => {
  const end = at("2026-12-12T00:00:00Z");
  it("calls a mentor inactive only after they have had time to settle in", () => {
    expect(isInactive(at("2026-10-01T00:00:00Z"), false, end)).toBe(true);
    expect(isInactive(at("2026-10-01T00:00:00Z"), true, end)).toBe(false);
    expect(isInactive(at("2026-12-05T00:00:00Z"), false, end)).toBe(false);
  });
  it("allows one nudge a week", () => {
    expect(canNudge(null, end)).toBe(true);
    expect(canNudge(at("2026-12-08T00:00:00Z"), end)).toBe(false);
    expect(canNudge(at("2026-12-04T00:00:00Z"), end)).toBe(true);
  });
  it("picks the latest date", () => {
    expect(latest(null, at("2026-01-02"), undefined, at("2026-01-01"))).toEqual(at("2026-01-02"));
    expect(latest(null)).toBeNull();
  });
});

describe("reports: takeaways", () => {
  const base = { rangeLabel: "Last 30 days", priorLabel: "prior 30 days", newProfiles: 12, newProfilesPrev: 10, booked: 9, completed: 8, missed: 1, noShow: 11.1, noShowPrev: 20, inactive: 2, approvedMentors: 10, articles: 3, articlesPrev: 1 };
  it("leads with good news and names what needs a hand", () => {
    const t = takeaways(base).map((x) => x.text);
    expect(t[0]).toBe("New profiles are up 20% compared with the prior 30 days (12).");
    expect(t).toContain("89% of calls that were due went ahead (8 calls held).");
    expect(t).toContain("The no-show rate improved to 11.1% (from 20%).");
    expect(t).toContain("2 mentors have had no activity in the period (20% of approved mentors). A friendly nudge helps.");
    expect(t).toContain("3 new articles published, up 200% compared with the prior 30 days.");
  });
  it("handles a quiet period without inventing numbers", () => {
    const t = takeaways({ ...base, newProfiles: 0, newProfilesPrev: 0, booked: 0, completed: 0, missed: 0, noShow: null, noShowPrev: null, inactive: 0, articles: 0, articlesPrev: 0 });
    expect(t.map((x) => x.text)).toEqual(["No new profiles in the last 30 days.", "Every approved mentor was active in the period.", "No new articles were published. The library stays fresh with one or two a month."]);
  });
});
