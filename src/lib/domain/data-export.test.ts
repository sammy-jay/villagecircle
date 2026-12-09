import { describe, expect, it } from "vitest";
import { exportCsv, exportValue } from "./data-export";

const tz = "America/Chicago";
const now = new Date("2026-12-08T21:40:00Z");
const lines = (csv: string) => csv.replace(/^﻿/, "").split("\n");

describe("data export (EX14) is readable by the member", () => {
  const csv = exportCsv({
    exportedAt: now.toISOString(),
    account: { name: "Jordan Ramirez", emailAddress: "jordan@example.com", dateOfBirth: new Date("2006-03-12T00:00:00Z"), roles: ["PARTICIPANT"], createdAt: new Date("2026-10-01T15:00:00Z") },
    profile: { stage: "In college or university", journey: ["Student or recent graduate", "Other"], journeyNote: null, interests: [] },
    goals: [],
    asks: [{ topic: "Career conversations", state: "IN_TEAM_REVIEW", submittedAt: "2026-12-01T16:30:00.000Z", answers: { "What would you like guidance on?": "Moving into tech.", "Call length": "60 minutes" } }],
    savedResources: [{ title: "=HYPERLINK(\"x\")", at: now }],
  }, { tz, now });

  it("opens with a byte-order mark and plain column names", () => {
    expect(csv.startsWith("﻿")).toBe(true);
    expect(lines(csv)[0]).toBe("Section,Item,Detail,Value");
  });
  it("starts with a short note on how to read the file", () => {
    expect(lines(csv)[1]).toMatch(/^About this file,,What this is,/);
    expect(csv).toContain("About this file,,How to read it,");
  });
  it("uses plain section names and labels, never field names from the code", () => {
    expect(csv).toContain("Your account,,Email address,jordan@example.com");
    expect(csv).toContain("Your profile,,Where you are right now,In college or university");
    expect(csv).toContain(`Your profile,,Your current situation,"Student or recent graduate, Other"`);
    expect(csv).not.toMatch(/emailAddress|journeyNote|IN_TEAM_REVIEW|PARTICIPANT/);
  });
  it("names each record and spells out the answers", () => {
    expect(csv).toContain("Your Asks,Ask 1: Career conversations,Status,In team review");
    expect(csv).toContain("Your Asks,Ask 1: Career conversations,What would you like guidance on?,Moving into tech.");
  });
  it("says None for an empty list and leaves out empty fields", () => {
    expect(csv).toContain("Your goals,,,None");
    expect(csv).not.toContain("Anything else you told us");
  });
  it("shows dates people can read, birthdays without a time", () => {
    expect(csv).toContain("Date of birth,\"Mar 12, 2006\"");
    expect(exportValue("submittedAt", "2026-12-01T16:30:00.000Z", tz)).toBe("Dec 1, 2026, 10:30 AM CST");
    expect(exportValue("approved", false, tz)).toBe("No");
  });
  it("cannot run spreadsheet formulas", () => {
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
