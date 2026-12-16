/*
 * Mentor profile photos: the rules, kept pure so they are tested.
 * A photo is shown to participants and guardians only after the team approves it. The mentor always sees their own,
 * and the team sees every photo, so it can be reviewed.
 */

export type PhotoStatus = "PENDING" | "APPROVED" | "REJECTED";

/** Stored size: a 512px square, enough for the largest avatar (92px) on a 3x screen. */
export const PHOTO_SIZE = 512;
/** The browser shrinks the photo before sending it (to about 150 KB); a file this big was not shrunk and is refused. It stays under the 1 MB server-action limit. */
export const PHOTO_MAX_UPLOAD = 900_000;
/** Smaller than this (shortest side, in pixels) looks blurry in the profile header. */
export const PHOTO_MIN_SIDE = 200;

/** Address of a photo. `version` changes with every new photo, so browsers never show a stale one. */
export function photoUrl(userId: string, version: Date | null | undefined): string | null {
  return version ? `/api/photos/${userId}?v=${version.getTime()}` : null;
}

/** The photo a member is shown for a mentor: only an approved one, and none for a suspended or closed account (initials then). */
export const mentorPhoto = (userId: string, approvedAt: Date | null | undefined, userStatus: string | null | undefined) =>
  userStatus === "SUSPENDED" || userStatus === "CLOSED" ? null : photoUrl(userId, approvedAt);

/** Who may load a photo: its owner and the team always; any other signed-in member only an approved photo of an active account. */
export function canSeePhoto(v: { viewerId: string; team: boolean; ownerId: string; status: string; ownerActive: boolean }): boolean {
  if (v.viewerId === v.ownerId || v.team) return true;
  return v.status === "APPROVED" && v.ownerActive;
}

/** What mentors are asked for. Shown next to the upload and used by reviewers. */
export const PHOTO_RULES = [
  "A clear, recent photo of your face, on your own",
  "No children or other people in it",
  "No logos, text or contact details",
] as const;

/** Reasons a reviewer can give when asking for a new photo. The mentor sees the reason. */
export const PHOTO_REJECT_REASONS = [
  "Your face is not clear enough",
  "Other people or children are in the photo",
  "Logos, text or contact details are in the photo",
  "It does not look like a photo of you",
  "Other",
] as const;
