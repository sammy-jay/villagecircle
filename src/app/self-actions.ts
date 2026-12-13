"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { addTask, answerCheckIn, createGoal, deleteGoal, deleteTask, setGoalProgress, toggleStep, updateGoal, updateTask } from "@/lib/insight";
import { saveProfile, SHOW_KEYS } from "@/lib/participant-profile";
import { setPref, PREF_KEYS, type PrefKey } from "@/lib/notifications";
import { createHelpRequest } from "@/lib/admin-data";
import { cancelDeletion, requestDeletion, requestExport } from "@/lib/safety-user";

export type SelfState = { ok?: boolean; error?: string; field?: string; [k: string]: unknown };
const uid = async () => (await getSession())?.user?.id || redirect("/login");
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/* ───── D17 / P06 SMART goals ───── */
const smartOf = (fd: FormData) => ({ statement: str(fd, "statement"), targetDate: str(fd, "targetDate") || undefined, specific: str(fd, "specific"), measurable: str(fd, "measurable"), achievable: str(fd, "achievable"), relevant: str(fd, "relevant") });
/** Create or edit a goal (`id` set). Creating also takes the action items typed in the panel. */
export async function saveGoalAction(_: SelfState, fd: FormData): Promise<SelfState> {
  const me = await uid(); const id = str(fd, "id");
  if (str(fd, "statement").length < 3) return { error: "Give your goal a short title.", field: "statement" };
  const r = id ? await updateGoal(me, id, smartOf(fd)) : await createGoal(me, { ...smartOf(fd), tasks: fd.getAll("task").map(String) });
  if (!r.ok) return { error: r.error };
  revalidatePath("/goals");
  redirect("/goals");
}
export async function addTaskAction(_: SelfState, fd: FormData): Promise<SelfState> {
  const r = await addTask(await uid(), str(fd, "goalId"), str(fd, "text"), str(fd, "due") || undefined);
  if (!r.ok) return { error: r.error };
  revalidatePath("/goals");
  return { ok: true, n: Date.now() };
}
export async function taskDoneAction(fd: FormData) {
  await updateTask(await uid(), str(fd, "goalId"), str(fd, "taskId"), { done: fd.get("done") === "1" });
  revalidatePath("/goals");
}
export async function editTaskAction(_: SelfState, fd: FormData): Promise<SelfState> {
  const r = await updateTask(await uid(), str(fd, "goalId"), str(fd, "taskId"), { text: str(fd, "text"), due: str(fd, "due") });
  if (!r.ok) return { error: r.error };
  revalidatePath("/goals");
  return { ok: true, n: Date.now() };
}
export async function deleteTaskAction(fd: FormData) {
  await deleteTask(await uid(), str(fd, "goalId"), str(fd, "taskId"));
  revalidatePath("/goals");
}
export async function goalProgressAction(fd: FormData) {
  await setGoalProgress(await uid(), str(fd, "id"), str(fd, "progress"));
  revalidatePath("/goals");
}
export async function deleteGoalAction(fd: FormData) {
  await deleteGoal(await uid(), str(fd, "id"));
  revalidatePath("/goals");
}
export async function stepAction(fd: FormData) {
  await toggleStep(await uid(), str(fd, "askId"), Number(str(fd, "index")), fd.get("done") === "1");
  revalidatePath("/goals");
}

/* ───── D22 check-in ───── */
export async function checkInAction(_: SelfState, fd: FormData): Promise<SelfState> {
  const r = await answerCheckIn(await uid(), str(fd, "id"), str(fd, "answer"), [str(fd, "note"), str(fd, "feeling") && `Feeling: ${str(fd, "feeling")}`, str(fd, "feelingMore")].filter(Boolean).join(". "));
  if (!r.ok) return { error: r.error };
  revalidatePath("/goals/check-in");
  return { ok: true };
}

/* ───── N07 profile and privacy ───── */
export async function profileAction(_: SelfState, fd: FormData): Promise<SelfState> {
  const cohort = str(fd, "cohort");
  const r = await saveProfile(await uid(), {
    cohort: cohort || null, region: str(fd, "region") || null, journey: fd.getAll("journey").map(String), journeyNote: str(fd, "journeyNote"), support: fd.getAll("support").map(String),
    goal: str(fd, "goal"), goalMore: str(fd, "goalMore"),
    show: Object.fromEntries(SHOW_KEYS.map((k) => [k, fd.get(`show_${k}`) === "on"])),
  });
  if (!r.ok) return { error: r.error };
  revalidatePath("/settings/profile"); revalidatePath("/me");
  return { ok: true, savedAt: new Date().toISOString() };
}

/* ───── N10 notification preferences ───── */
export async function prefsAction(_: SelfState, fd: FormData): Promise<SelfState> {
  const id = await uid();
  for (const k of PREF_KEYS) await setPref(id, k as PrefKey, fd.get(k) === "on");
  revalidatePath("/settings/notifications");
  return { ok: true, savedAt: new Date().toISOString() };
}

/* ───── N11 contact the team ───── */
/** /contact for signed-in people. The role on the request comes from the account (same order as the settings pages), never from the form. */
export async function contactAction(_: SelfState, fd: FormData): Promise<SelfState> {
  const id = await uid();
  const roles = (await getSession())?.user?.roles ?? [];
  const fromRole = roles.includes("PARTICIPANT") ? "PARTICIPANT" : roles.includes("MENTOR") ? "MENTOR" : roles.includes("GUARDIAN") ? "GUARDIAN" : "MEMBER";
  const about = [str(fd, "about"), str(fd, "aboutMore"), str(fd, "soon") && `How soon: ${str(fd, "soon")}`].filter(Boolean).join(". ");
  const message = str(fd, "message");
  if (message.length < 5) return { error: "Tell us a little more.", field: "message" };
  const r = await createHelpRequest({ fromUserId: id, fromRole, about: about || "General", message: message.slice(0, 1000) });
  if (!r.ok) return { error: r.error };
  return { ok: true, escalated: "escalated" in r ? r.escalated : false };
}

/* ───── D21 data ───── */
export async function exportAction(_: SelfState): Promise<SelfState> {
  const r = await requestExport(await uid());
  if (r.ok) revalidatePath("/settings/data");
  return r.ok ? { ok: true } : { error: r.error };
}
export async function deletionAction(_: SelfState, fd: FormData): Promise<SelfState> {
  const r = await requestDeletion(await uid(), { word: str(fd, "word"), email: str(fd, "email") });
  if (!r.ok) return { error: r.error };
  return { ok: true, until: r.purgeAfter.toISOString() }; // the form signs out on the client, then lands on P02-D2
}
export async function cancelDeletionAction() {
  await cancelDeletion(await uid());
  revalidatePath("/settings");
}
