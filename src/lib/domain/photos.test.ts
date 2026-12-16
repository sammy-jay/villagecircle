import { describe, expect, it } from "vitest";
import { canSeePhoto, mentorPhoto, photoUrl } from "./photos";
import { toDirectoryCard } from "./village";
import { toMentorCard } from "./views";

const owner = "6b1857598742137e6db4fcad";
const viewer = "6b18577b8742137e6db4fd05";
const at = new Date("2026-12-16T10:00:00Z");

describe("mentor photos: who sees what", () => {
  it("members only see an approved photo of an active account", () => {
    const base = { viewerId: viewer, team: false, ownerId: owner, ownerActive: true };
    expect(canSeePhoto({ ...base, status: "APPROVED" })).toBe(true);
    expect(canSeePhoto({ ...base, status: "PENDING" })).toBe(false);
    expect(canSeePhoto({ ...base, status: "REJECTED" })).toBe(false);
    expect(canSeePhoto({ ...base, status: "APPROVED", ownerActive: false })).toBe(false);
  });
  it("the mentor and the team see it whatever its status, so it can be checked", () => {
    expect(canSeePhoto({ viewerId: owner, team: false, ownerId: owner, status: "PENDING", ownerActive: true })).toBe(true);
    expect(canSeePhoto({ viewerId: viewer, team: true, ownerId: owner, status: "REJECTED", ownerActive: true })).toBe(true);
  });
  it("no approval, or a suspended or closed account, means initials", () => {
    expect(mentorPhoto(owner, null, "ACTIVE")).toBeNull();
    expect(mentorPhoto(owner, at, "SUSPENDED")).toBeNull();
    expect(mentorPhoto(owner, at, "CLOSED")).toBeNull();
    expect(mentorPhoto(owner, at, "PAUSED")).toBe(photoUrl(owner, at));
  });
  it("the address changes with each approval, so no browser shows an old photo", () => {
    expect(photoUrl(owner, at)).toBe(`/api/photos/${owner}?v=${at.getTime()}`);
    expect(photoUrl(owner, new Date(at.getTime() + 1))).not.toBe(photoUrl(owner, at));
  });
  it("cards carry only the address, never the photo or anything about its review", () => {
    const src = { id: "m1", name: "Kwame Mensah", bio: "", primaryExpertise: "EXP-ENG", extraExpertise: [], languages: [], countryOfOrigin: null, verification: "APPROVED", codeOfConductAt: at, orientationDoneAt: at, visibility: "LISTED", clearedForMinors: false, monthlyHours: 1, userStatus: "ACTIVE", thanksCount: 0 };
    expect(toDirectoryCard({ ...src, photo: photoUrl(owner, at), note: "Blurry", data: Buffer.from("x") }, (c) => c).photo).toBe(photoUrl(owner, at));
    expect(toDirectoryCard(src, (c) => c).photo).toBeNull();
    const card = toMentorCard({ name: "Kwame Mensah", primaryExpertise: "EXP-ENG", extraExpertise: [], languages: [], monthlyHours: 1, clearedForMinors: false, verified: true }, (c) => c);
    expect(card.photo).toBeNull();
  });
});
