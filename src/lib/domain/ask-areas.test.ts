import { describe, expect, it } from "vitest";
import { areasFor, cleanAreas } from "./ask-areas";

describe("Ask areas (D2)", () => {
  it("uses the client's list for career conversations, ending in Other", () => {
    expect(areasFor("career-conversations")).toEqual(["Career exploration", "Career transition", "Interview preparation", "Career advancement", "Returning to work", "Resume guidance", "Professional networking", "Choosing a career path", "Other"]);
  });
  it("falls back to a general list for topics added later", () => {
    expect(areasFor("something-new").at(-1)).toBe("Other");
    expect(areasFor(undefined)).toEqual(areasFor("something-new"));
  });
  it("keeps only the topic's areas, once each, in list order", () => {
    expect(cleanAreas("career-conversations", ["Resume guidance", "Funding", "Career exploration", "Resume guidance"])).toEqual(["Career exploration", "Resume guidance"]);
  });
});
