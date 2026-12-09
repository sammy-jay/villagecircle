import { describe, expect, it } from "vitest";
import { cleanTaskLines, goalHealth, goalPct, progressFromTasks, smartFilled } from "./goals";

const t = (done: boolean) => ({ done });
const day = (s: string) => new Date(`${s}T12:00:00Z`);

describe("SMART goals", () => {
  it("progress is the share of tasks done", () => {
    expect(goalPct([t(true), t(true), t(false)])).toBe(67);
    expect(goalPct([t(true), t(false), t(false), t(false)])).toBe(25);
    expect(goalPct([])).toBe(0);
    expect(goalPct([], true)).toBe(100);
  });
  it("keeps the stored progress in step with the tasks", () => {
    expect(progressFromTasks([t(false)])).toBe("NOT_STARTED");
    expect(progressFromTasks([t(true), t(false)])).toBe("IN_PROGRESS");
    expect(progressFromTasks([t(true), t(true)])).toBe("ACHIEVED");
  });
  it("says when a goal needs attention", () => {
    const createdAt = day("2026-11-01"); const targetDate = day("2026-12-31");
    expect(goalHealth({ pct: 100, createdAt, targetDate }, day("2026-12-01"))).toBe("COMPLETED");
    expect(goalHealth({ pct: 0, createdAt, targetDate }, day("2026-11-05"))).toBe("NOT_STARTED");
    expect(goalHealth({ pct: 50, createdAt, targetDate }, day("2026-12-01"))).toBe("ON_TRACK");
    expect(goalHealth({ pct: 10, createdAt, targetDate }, day("2026-12-20"))).toBe("NEEDS_ATTENTION");
    expect(goalHealth({ pct: 60, createdAt, targetDate }, day("2027-01-02"))).toBe("NEEDS_ATTENTION");
    expect(goalHealth({ pct: 0, createdAt, targetDate: null }, day("2027-06-01"))).toBe("NOT_STARTED");
  });
  it("cleans task lines", () => {
    expect(cleanTaskLines(["  Book a mock interview ", "", "book a mock  interview", "Save the feedback"])).toEqual(["Book a mock interview", "Save the feedback"]);
  });
  it("marks which SMART letters are filled in", () => {
    expect(smartFilled({ specific: "Three mock interviews", measurable: " ", targetDate: day("2026-12-31") })).toEqual({ S: true, M: false, A: false, R: false, T: true });
  });
});
