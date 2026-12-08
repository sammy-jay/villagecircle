import { describe, expect, it } from "vitest";
import { checkJourneyNote, cleanJourney, JOURNEY_NOTE_MAX, JOURNEY_OPTIONS } from "./participant-journey";

describe("participant journey (onboarding step 2)", () => {
  it("is a short list ending in Other", () => {
    expect(JOURNEY_OPTIONS.length).toBeLessThanOrEqual(12);
    expect(JOURNEY_OPTIONS.at(-1)).toBe("Other");
  });
  it("keeps only known options, once each, in list order", () => {
    expect(cleanJourney(["Seeking personal growth", "Made up", "Exploring career options", "Seeking personal growth"])).toEqual(["Exploring career options", "Seeking personal growth"]);
    expect(cleanJourney([])).toEqual([]);
  });
  it("allows an empty note, trims it, and refuses long notes or contact details", () => {
    expect(checkJourneyNote("   ")).toEqual({ ok: true, note: null });
    expect(checkJourneyNote("  I want to move into nursing.  ")).toEqual({ ok: true, note: "I want to move into nursing." });
    expect(checkJourneyNote("x".repeat(JOURNEY_NOTE_MAX + 1)).ok).toBe(false);
    expect(checkJourneyNote("text me on 555 123 4567 8").ok).toBe(false);
  });
});
