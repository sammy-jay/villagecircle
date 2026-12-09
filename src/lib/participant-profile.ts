import { z } from "zod";
import { db } from "./db";
import { audit } from "./audit";
import { isMinor } from "./domain/age";
import { detectContactDetails } from "./domain/contact-detect";
import { checkJourneyNote, cleanJourney } from "./domain/participant-journey";
import { cleanSupport } from "./domain/participant-support";
import type { R } from "./asks";

/**
 * N07: which profile parts a mentor may see. The first name and age band are always shown and cannot be switched off:
 * mentors must know when they are speaking with someone under 18. Last name, school or workplace, contact details,
 * journey and note never are.
 */
export const SHOW_KEYS = ["stage", "support", "goal", "state"] as const;
export type ShowKey = (typeof SHOW_KEYS)[number];
const showKey = (userId: string) => `profile-show:${userId}`;

export async function profileView(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, include: { participant: true } });
  if (!u?.participant) return null;
  const s = await db.setting.findUnique({ where: { key: showKey(userId) } });
  const v = (s?.value ?? {}) as Partial<Record<ShowKey, boolean>>;
  const show = Object.fromEntries(SHOW_KEYS.map((k) => [k, v[k] !== false])) as Record<ShowKey, boolean>;
  const goal = u.participant.goalsText;
  return {
    first: u.name.split(" ")[0] ?? "", band: u.dateOfBirth && isMinor(u.dateOfBirth) ? "15 to 17" : "18 and over", cohort: u.participant.cohort, country: u.countryOfResidence, region: u.region, town: u.town,
    journey: u.participant.journey, journeyNote: u.participant.journeyNote ?? "", support: u.participant.support, goal: goal[0] ?? "", goalMore: goal[1] ?? "", languages: u.languages,
    show, updatedAt: u.participant.updatedAt,
  };
}

const input = z.object({
  cohort: z.enum(["HIGH_SCHOOL", "COLLEGE", "GRADUATE", "EARLY_CAREER"]).nullable(),
  region: z.string().max(60).nullable(),
  journey: z.array(z.string().max(80)).max(20),
  journeyNote: z.string().max(2000),
  support: z.array(z.string().max(80)).max(30),
  goal: z.string().max(120), goalMore: z.string().max(300),
  show: z.record(z.enum(SHOW_KEYS), z.boolean()),
});

/** Saves the profile and the visibility switches. Free text is refused if it holds contact details. */
export async function saveProfile(userId: string, raw: unknown): Promise<R> {
  const p = input.safeParse(raw); if (!p.success) return { ok: false, error: "Check the form and try again." };
  const d = p.data;
  if (detectContactDetails(`${d.goal} ${d.goalMore}`).length) return { ok: false, error: "Please take out phone numbers, emails or handles." };
  const note = checkJourneyNote(d.journeyNote); if (!note.ok) return { ok: false, error: note.error };
  const u = await db.user.findUnique({ where: { id: userId }, include: { participant: true } }); if (!u?.participant) return { ok: false, error: "Not available." };
  await db.participantProfile.update({ where: { id: u.participant.id }, data: { cohort: d.cohort, journey: cleanJourney(d.journey), journeyNote: note.note, support: cleanSupport(d.support), goalsText: [d.goal, d.goalMore].filter(Boolean) } });
  await db.user.update({ where: { id: userId }, data: { region: d.region } });
  await db.setting.upsert({ where: { key: showKey(userId) }, update: { value: d.show }, create: { key: showKey(userId), value: d.show } });
  await audit(userId, "profile.updated", "ParticipantProfile", u.participant.id);
  return { ok: true };
}
