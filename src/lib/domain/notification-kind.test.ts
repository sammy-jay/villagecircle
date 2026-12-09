import { describe, expect, it } from "vitest";
import { countByCategory, groupByWhen, noticeCategory, noticeIcon, noticeLink, noticeTime, visibleCategories, whenGroup } from "./notification-kind";

const TZ = "America/Chicago";
const now = new Date("2026-12-09T18:00:00Z"); // Wed 9 Dec, 12:00 in Chicago

describe("notification categories", () => {
  it("puts each event in the tab a person would look in", () => {
    expect(noticeCategory("connection.reminder")).toBe("scheduling");
    expect(noticeCategory("connection.missed")).toBe("scheduling");
    expect(noticeCategory("ask.approve_time")).toBe("tasks"); // the guardian has to answer
    expect(noticeCategory("ask.guardian_approved_time")).toBe("scheduling");
    expect(noticeCategory("thread.message")).toBe("messages");
    expect(noticeCategory("help.reply")).toBe("messages");
    expect(noticeCategory("checkin.due")).toBe("tasks");
    expect(noticeCategory("conversation.close_out")).toBe("tasks");
    expect(noticeCategory("ask.authorize")).toBe("tasks");
    expect(noticeCategory("ask.authorized")).toBe("updates"); // the answer, not the request
    expect(noticeCategory("conversation.thanks")).toBe("recognition");
    expect(noticeCategory("thanks.received")).toBe("recognition");
    expect(noticeCategory("hours.reached")).toBe("recognition");
    expect(noticeCategory("incident.new")).toBe("safety");
    expect(noticeCategory("mentor.suspended")).toBe("safety");
    expect(noticeCategory("thread.flagged")).toBe("safety");
    expect(noticeCategory("data.export")).toBe("updates");
    expect(noticeCategory("something.new")).toBe("updates");
  });
  it("picks a closer icon when there is one", () => {
    expect(noticeIcon("connection.reminder")).toBe("clock");
    expect(noticeIcon("connection.rebooked")).toBe("calendar");
    expect(noticeIcon("thanks.received")).toBe("heart");
    expect(noticeIcon("data.export")).toBe("download");
  });
  it("shows Updates and Safety tabs only when they have something", () => {
    const counts = countByCategory(["connection.reminder", "thanks.received", "thanks.received"].map(noticeCategory));
    expect(counts.recognition).toBe(2);
    expect(counts.scheduling).toBe(1);
    expect(counts.updates).toBe(0);
    expect(visibleCategories(counts)).toEqual(["scheduling", "messages", "tasks", "recognition"]);
    expect(visibleCategories(countByCategory(["incident.new"].map(noticeCategory)))).toContain("safety");
  });
});

describe("notification links", () => {
  it("never sends a signed-in person to the public landing page", () => {
    expect(noticeLink("broadcast.announcement", "/")).toBe("/notifications?f=messages");
    expect(noticeLink("connection.confirmed", "/")).toBeNull(); // the role's fallback applies
    expect(noticeLink("connection.confirmed", "/asks/1")).toBe("/asks/1");
    expect(noticeLink("thread.message", null)).toBeNull();
  });
});

describe("notification times", () => {
  it("groups by the day in the app's time zone", () => {
    expect(whenGroup(new Date("2026-12-09T07:00:00Z"), now, TZ)).toBe("Today"); // 01:00 Chicago
    expect(whenGroup(new Date("2026-12-09T05:00:00Z"), now, TZ)).toBe("This week"); // 23:00 on the 8th in Chicago
    expect(whenGroup(new Date("2026-12-03T18:00:00Z"), now, TZ)).toBe("This week");
    expect(whenGroup(new Date("2026-12-02T18:00:00Z"), now, TZ)).toBe("Earlier");
  });
  it("labels the time the way the group reads", () => {
    expect(noticeTime(new Date("2026-12-09T16:24:00Z"), now, TZ)).toBe("10:24 AM");
    expect(noticeTime(new Date("2026-12-08T18:00:00Z"), now, TZ)).toBe("Yesterday");
    expect(noticeTime(new Date("2026-12-05T18:00:00Z"), now, TZ)).toBe("Sat");
    expect(noticeTime(new Date("2026-11-28T18:00:00Z"), now, TZ)).toBe("Nov 28");
    expect(noticeTime(new Date("2025-11-28T18:00:00Z"), now, TZ)).toBe("Nov 28, 2025");
  });
  it("keeps groups in order and drops empty ones", () => {
    const rows = [{ at: new Date("2026-12-09T16:00:00Z") }, { at: new Date("2026-11-01T16:00:00Z") }];
    expect(groupByWhen(rows, now, TZ).map(([g, r]) => [g, r.length])).toEqual([["Today", 1], ["Earlier", 1]]);
  });
});
