/**
 * M12 step 2 and N07: "Which of these best describes your current situation?" Pick any, or none: it is optional.
 * Kept short on purpose: giving back and mentoring others belongs to mentor sign-up, so it is not here.
 * Stored as the labels, like the other profile options. Pure: no database.
 */
import { detectContactDetails } from "./contact-detect";

export const JOURNEY_OPTIONS = [
  "Exploring career options",
  "Student or recent graduate",
  "Early-career professional",
  "Looking to advance in my career",
  "Transitioning to a new career",
  "Returning to the workforce",
  "Navigating life or work in a new country",
  "Starting or growing a business",
  "First-generation college student or graduate",
  "Looking to expand my professional network",
  "Seeking personal growth",
  "Other",
] as const;

/** "Anything else you would like us to know?": the team reads it. Mentors never see it. */
export const JOURNEY_NOTE_MAX = 300;

/** Only known options, each once, in the order they are listed. */
export function cleanJourney(values: readonly string[]): string[] {
  return JOURNEY_OPTIONS.filter((o) => values.includes(o));
}

/** The note, trimmed, or a reason it cannot be saved. Empty is fine. */
export function checkJourneyNote(note: string): { ok: true; note: string | null } | { ok: false; error: string } {
  const n = note.trim();
  if (n.length > JOURNEY_NOTE_MAX) return { ok: false, error: `Please keep it under ${JOURNEY_NOTE_MAX} characters.` };
  if (detectContactDetails(n).length) return { ok: false, error: "Please leave out phone numbers, emails and handles. Everything stays on the platform." };
  return { ok: true, note: n || null };
}
