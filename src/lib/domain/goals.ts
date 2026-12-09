/**
 * D17 / P06 SMART goals. A goal has a title, the four SMART answers, a target date (the T) and a checklist of tasks.
 * Progress is the share of tasks done, so the percentage always means something. Pure: no database.
 */
export const SMART_PARTS = [
  { key: "specific", letter: "S", label: "Specific", prompt: "What exactly do you want to do?", example: "Do three mock technical interviews with a real interviewer." },
  { key: "measurable", letter: "M", label: "Measurable", prompt: "How will you track your progress?", example: "Three interviews done, with written feedback from each." },
  { key: "achievable", letter: "A", label: "Achievable", prompt: "Is it realistic with your current time and resources?", example: "One a week fits around my classes. The practice sites are free." },
  { key: "relevant", letter: "R", label: "Relevant", prompt: "Why does this goal matter to you?", example: "Internship interviews start in January and I freeze when I explain my thinking." },
] as const;
export type SmartKey = (typeof SMART_PARTS)[number]["key"];
export const SMART_MAX = 300;
export const TITLE_MAX = 120;
export const TASK_MAX = 160;
export const TASKS_MAX = 20;

export type GoalTask = { id: string; text: string; done: boolean; due?: Date | null };
export type GoalHealth = "COMPLETED" | "ON_TRACK" | "NEEDS_ATTENTION" | "NOT_STARTED";
export const HEALTH_LABEL: Record<GoalHealth, string> = { COMPLETED: "Completed", ON_TRACK: "On track", NEEDS_ATTENTION: "Needs attention", NOT_STARTED: "Not started" };

/** Share of tasks done, 0 to 100. A goal with no tasks counts as done only when it is marked achieved. */
export function goalPct(tasks: readonly Pick<GoalTask, "done">[], achieved = false): number {
  if (!tasks.length) return achieved ? 100 : 0;
  return Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100);
}

/** The stored progress that follows from the tasks, so reports and the monthly review stay in step. */
export function progressFromTasks(tasks: readonly Pick<GoalTask, "done">[]): "NOT_STARTED" | "IN_PROGRESS" | "ACHIEVED" {
  const done = tasks.filter((t) => t.done).length;
  return done === 0 ? "NOT_STARTED" : done === tasks.length ? "ACHIEVED" : "IN_PROGRESS";
}

/**
 * On track, needs attention or not started. A goal needs attention when its date has passed, or when more of the
 * time has gone than the work done allows (a quarter behind or worse).
 */
export function goalHealth(g: { pct: number; createdAt: Date; targetDate?: Date | null }, now: Date = new Date()): GoalHealth {
  if (g.pct >= 100) return "COMPLETED";
  if (g.targetDate) {
    if (now > g.targetDate) return "NEEDS_ATTENTION";
    const span = g.targetDate.getTime() - g.createdAt.getTime();
    const used = span > 0 ? (now.getTime() - g.createdAt.getTime()) / span : 1;
    if (used - g.pct / 100 > 0.25) return "NEEDS_ATTENTION";
  }
  return g.pct === 0 ? "NOT_STARTED" : "ON_TRACK";
}

/** Task lines from a form or from a mentor's next steps: trimmed, no blanks or repeats, within the limits. */
export function cleanTaskLines(lines: readonly string[]): string[] {
  const out: string[] = [];
  for (const l of lines) { const t = l.trim().replace(/\s+/g, " ").slice(0, TASK_MAX); if (t && !out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t); }
  return out.slice(0, TASKS_MAX);
}

/** Which SMART letters have an answer, for the chips on each goal. The T is the target date. */
export function smartFilled(g: Partial<Record<SmartKey, string | null>> & { targetDate?: Date | null }): Record<"S" | "M" | "A" | "R" | "T", boolean> {
  return { S: !!g.specific?.trim(), M: !!g.measurable?.trim(), A: !!g.achievable?.trim(), R: !!g.relevant?.trim(), T: !!g.targetDate };
}
