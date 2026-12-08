import { describe, expect, it } from "vitest";
import { cleanSupport, SUPPORT_GROUPS, SUPPORT_OPTIONS } from "./participant-support";

describe("participant support (onboarding step 3)", () => {
  it("has the three groups, each short, with no label used twice", () => {
    expect(SUPPORT_GROUPS.map((g) => g.title)).toEqual(["Mentorship needs", "Current challenges", "Connections and opportunities"]);
    for (const g of SUPPORT_GROUPS) expect(g.options.length).toBeLessThanOrEqual(6);
    expect(new Set(SUPPORT_OPTIONS).size).toBe(SUPPORT_OPTIONS.length);
  });
  it("does not talk only to students", () => {
    expect(SUPPORT_OPTIONS.join(" ")).not.toMatch(/\b(class|grade|school|exam)/i);
  });
  it("keeps only known options, once each, in list order", () => {
    expect(cleanSupport(["Jobs and internships", "Made up", "Career guidance", "Career guidance"])).toEqual(["Career guidance", "Jobs and internships"]);
  });
});
