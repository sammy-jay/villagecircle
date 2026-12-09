import { describe, expect, it } from "vitest";
import { splitConcern } from "./admin-safety-1";

describe("concern text for the team", () => {
  it("separates the option picked from the reporter's own words", () => {
    expect(splitConcern("Detail: Something else\nNoticed that whenever I am on a call I am asked to be on camera.")).toEqual({ picked: "Something else", words: "Noticed that whenever I am on a call I am asked to be on camera." });
  });
  it("handles a pick with no words, and words with no pick", () => {
    expect(splitConcern("Detail: They were late")).toEqual({ picked: "They were late", words: "" });
    expect(splitConcern("They asked for my number.")).toEqual({ picked: null, words: "They asked for my number." });
  });
});
