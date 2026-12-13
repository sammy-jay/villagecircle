"use server";

import { revalidatePath } from "next/cache";
import { adminActor } from "@/lib/admin-ctx";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { NUDGE_COOLDOWN_DAYS, canNudge } from "@/lib/domain/reports";
import { firstName } from "@/lib/domain/views";
import { notify } from "@/lib/notify";

export type NudgeState = { ok?: boolean; error?: string };

/** A4 "Send nudge": a friendly in-app note and email to a quiet mentor. Once a week at most, and every nudge is logged. */
export async function nudgeMentorAction(_: NudgeState, fd: FormData): Promise<NudgeState> {
  const a = await adminActor("mentors.nudge"); if (!a.ok) return { error: a.error };
  const userId = String(fd.get("userId") ?? "");
  if (!/^[a-f0-9]{24}$/i.test(userId)) return { error: "That mentor could not be found." };
  const m = await db.mentorProfile.findUnique({ where: { userId }, select: { verification: true, user: { select: { name: true, status: true } } } });
  if (!m || m.verification !== "APPROVED" || m.user.status === "SUSPENDED" || m.user.status === "CLOSED") return { error: "Only approved, active mentors can be nudged." };
  const last = await db.auditEvent.findFirst({ where: { action: "mentor.nudged", objectId: userId }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  if (!canNudge(last?.createdAt ?? null)) return { error: `${firstName(m.user.name)} was nudged in the last ${NUDGE_COOLDOWN_DAYS} days.` };
  await notify(userId, "mentor.nudge", "The village would love your help",
    "Young people are asking for help in areas like yours. Open your mentor home to see what is waiting, or update your availability. One conversation a month makes a real difference.",
    { link: "/mentor", dedupeKey: `nudge:${userId}:${new Date().toISOString().slice(0, 10)}` });
  await audit(a.actor.id, "mentor.nudged", "User", userId);
  revalidatePath("/admin/reports");
  return { ok: true };
}
