"use client";

import { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Icon } from "@/components/dc/icons";
import { useConfirmSubmit } from "@/components/app/confirm";
import { FieldWrap, SubmitButton, TextField, areaClass, fieldClass } from "@/components/forms/fields";
import { addTaskAction, deleteGoalAction, deleteTaskAction, editTaskAction, saveGoalAction, taskDoneAction, type SelfState } from "@/app/self-actions";
import { SMART_MAX, SMART_PARTS, TASK_MAX, TITLE_MAX, type SmartKey } from "@/lib/domain/goals";
import { cn } from "@/lib/cn";

const LETTER_TONE = ["bg-mint text-mint-ink", "bg-butter text-butter-ink", "bg-blush text-blush-ink", "bg-sand text-ink", "bg-blush text-blush-ink"];

function Step({ n, title, sub, children }: { n: number; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-start gap-2.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-forest font-display text-[14px] font-extrabold text-forest-ink">{n}</span>
        <div><h3 className="font-display text-[17px] font-extrabold leading-tight">{title}</h3>{sub && <p className="mt-0.5 text-[13px] text-stone">{sub}</p>}</div>
      </div>
      {children}
    </section>
  );
}

export type GoalEdit = { id: string; statement: string; targetIso: string; smart: Record<SmartKey, string> };

/** The Add Goal (or Edit goal) panel: 1 SMART, 2 action items (new goals only), 3 target date. */
export function GoalForm({ goal }: { goal?: GoalEdit }) {
  const [state, action] = useFormState<SelfState, FormData>(saveGoalAction, {});
  const [tasks, setTasks] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const add = () => { const t = draft.trim(); if (t && !tasks.some((x) => x.toLowerCase() === t.toLowerCase())) setTasks([...tasks, t]); setDraft(""); };
  return (
    <form action={action} className="flex flex-col gap-6">
      {goal && <input type="hidden" name="id" value={goal.id} />}
      <Step n={1} title="Define your goal (SMART)">
        <FieldWrap label={<>Goal title <span className="text-clay">*</span></>} htmlFor="g-title" error={state.field === "statement" ? state.error : undefined}>
          <TextField id="g-title" name="statement" maxLength={TITLE_MAX} defaultValue={goal?.statement} placeholder="e.g. Complete 3 mock interviews" aria-invalid={state.field === "statement" || undefined} />
        </FieldWrap>
        <p className="text-label font-bold text-bark">Make it a SMART goal</p>
        <div className="overflow-hidden rounded-[18px] border border-line">
          {SMART_PARTS.map((p, i) => (
            <details key={p.key} open={!!goal?.smart[p.key]} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-[11px] font-display text-[16px] font-extrabold", LETTER_TONE[i])}>{p.letter}</span>
                <span className="min-w-0 flex-1"><b className="block text-[14.5px]">{p.label}</b><span className="block text-[12.5px] text-stone">{p.prompt}</span></span>
                <Icon name="chevronRight" size={18} className="shrink-0 text-stone transition-transform group-open:rotate-90" />
              </summary>
              <div className="px-3.5 pb-3.5">
                <textarea name={p.key} rows={2} maxLength={SMART_MAX} defaultValue={goal?.smart[p.key]} placeholder={`e.g. ${p.example}`} aria-label={`${p.label}: ${p.prompt}`} className={cn(areaClass, "text-[15px] placeholder:italic")} />
              </div>
            </details>
          ))}
          <div className="flex items-center gap-3 px-3.5 py-3">
            <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-[11px] font-display text-[16px] font-extrabold", LETTER_TONE[4])}>T</span>
            <span className="min-w-0 flex-1"><b className="block text-[14.5px]">Time-bound</b><span className="block text-[12.5px] text-stone">When do you want to complete it? Set the date in the last step.</span></span>
          </div>
        </div>
      </Step>

      {!goal && (
        <Step n={2} title="Add action items" sub="Break your goal into smaller, trackable tasks. Your progress is how many are done.">
          {tasks.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {tasks.map((t) => (
                <li key={t} className="flex items-center gap-2.5 rounded-field border border-line bg-card px-3.5 py-2.5 text-[14.5px]">
                  <input type="hidden" name="task" value={t} />
                  <span className="size-[18px] shrink-0 rounded-[6px] border-2 border-line" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{t}</span>
                  <button type="button" onClick={() => setTasks(tasks.filter((x) => x !== t))} aria-label={`Remove: ${t}`} className="flex size-8 items-center justify-center rounded-full text-stone hover:bg-sand"><Icon name="x" size={15} /></button>
                </li>
              ))}
            </ul>
          )}
          {draft.trim() && <input type="hidden" name="task" value={draft.trim()} />}
          <div className="flex gap-2">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} maxLength={TASK_MAX} placeholder="Add an action item…" aria-label="Add an action item" className={cn(fieldClass, "min-w-0 flex-1")} />
            <button type="button" onClick={add} aria-label="Add action item" className="flex size-[54px] shrink-0 items-center justify-center rounded-field bg-forest text-forest-ink"><Icon name="plus" size={20} /></button>
          </div>
        </Step>
      )}

      <Step n={goal ? 2 : 3} title="Set a target date">
        <TextField name="targetDate" type="date" icon="calendar" defaultValue={goal?.targetIso} aria-label="Target date" />
      </Step>

      {state.error && state.field !== "statement" && <p role="alert" className="text-[14px] font-semibold text-clay">{state.error}</p>}
      <SubmitButton variant="forest" icon={goal ? "check" : "plus"} className="h-[54px] w-full" pendingText="Saving…">{goal ? "Save changes" : "Create goal"}</SubmitButton>
    </form>
  );
}

function IconSubmit({ icon, label, className }: { icon: "trash" | "check"; label: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} aria-label={label} title={label} className={cn("flex size-8 items-center justify-center rounded-full text-stone hover:bg-sand hover:text-ink disabled:opacity-50", className)}><Icon name={icon} size={15} /></button>;
}

export type TaskView = { id: string; text: string; done: boolean; due: string | null; dueIso: string };

/** One checklist row: tick, edit (pencil) and delete. Ticked tasks can still be edited or deleted. */
export function TaskRow({ goalId, t }: { goalId: string; t: TaskView }) {
  const [done, setDone] = useState(t.done);
  const [editing, setEditing] = useState(false);
  const [state, save] = useFormState<SelfState, FormData>(async (prev, fd) => { const r = await editTaskAction(prev, fd); if (r.ok) setEditing(false); return r; }, {});
  useEffect(() => setDone(t.done), [t.done]);
  const ids = <><input type="hidden" name="goalId" value={goalId} /><input type="hidden" name="taskId" value={t.id} /></>;
  if (editing) return (
    <li>
      <form action={save} className="flex flex-col gap-2 rounded-[14px] bg-sand p-2.5">
        {ids}
        <input name="text" defaultValue={t.text} maxLength={TASK_MAX} autoFocus aria-label="Task" className={cn(fieldClass, "h-11 text-[15px]")} />
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-[13px] font-bold text-bark">Due<input type="date" name="due" defaultValue={t.dueIso} className="h-10 rounded-[12px] border-2 border-line bg-card px-2.5 text-[14px]" /></label>
          <span className="flex-1" />
          <button type="button" onClick={() => setEditing(false)} className="dc-btn dc-btn-ghost h-10 px-4 text-[14px]">Cancel</button>
          <SubmitButton variant="forest" className="h-10 px-4 text-[14px]" pendingText="Saving…">Save</SubmitButton>
        </div>
        {state.error && <p role="alert" className="text-[13px] font-semibold text-clay">{state.error}</p>}
      </form>
    </li>
  );
  return (
    <li className="flex items-start gap-2.5">
      <form action={taskDoneAction} onSubmit={() => setDone(!done)}>
        {ids}<input type="hidden" name="done" value={done ? "0" : "1"} />
        <button type="submit" role="checkbox" aria-checked={done} aria-label={t.text} className={cn("mt-px flex size-[22px] shrink-0 items-center justify-center rounded-[7px] border-2", done ? "border-forest bg-forest text-forest-ink" : "border-line bg-card hover:border-stone")}>
          {done && <Icon name="check" size={13} strokeWidth={3} />}
        </button>
      </form>
      <span className={cn("min-w-0 flex-1 pt-px text-[14.5px] leading-[1.4]", done && "text-stone line-through")}>
        {t.text}{t.due && <span className="ml-2 inline-block text-[12px] font-semibold text-stone no-underline">Due {t.due}</span>}
      </span>
      <button type="button" onClick={() => setEditing(true)} aria-label={`Edit: ${t.text}`} title="Edit" className="flex size-8 shrink-0 items-center justify-center rounded-full text-stone hover:bg-sand hover:text-ink"><Icon name="pencil" size={15} /></button>
      <form action={deleteTaskAction}>{ids}<IconSubmit icon="trash" label={`Delete: ${t.text}`} /></form>
    </li>
  );
}

/** "Add a task" under a goal's checklist. */
export function AddTask({ goalId }: { goalId: string }) {
  const [state, action] = useFormState<SelfState, FormData>(addTaskAction, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  return (
    <form ref={form} action={action} className="flex flex-col gap-1.5">
      <input type="hidden" name="goalId" value={goalId} />
      <div className="flex gap-2">
        <input name="text" maxLength={TASK_MAX} placeholder="Add a task…" aria-label="Add a task" className={cn(fieldClass, "h-11 min-w-0 flex-1 text-[15px]")} />
        <SubmitButton variant="soft" icon="plus" className="h-11 px-4 text-[14px]" pendingText="Adding…">Add</SubmitButton>
      </div>
      {state.error && <p role="alert" className="text-[13px] font-semibold text-clay">{state.error}</p>}
    </form>
  );
}

/** Delete a whole goal, with the app's own confirmation. */
export function DeleteGoal({ id, title }: { id: string; title: string }) {
  const ask = useConfirmSubmit({ title: "Delete this goal?", body: `"${title}" and its tasks are removed for good.`, confirmLabel: "Delete goal", cancelLabel: "Keep it", danger: true });
  return (
    <form action={deleteGoalAction} onSubmit={ask.onSubmit}>
      {ask.dialog}
      <input type="hidden" name="id" value={id} />
      <IconSubmit icon="trash" label={`Delete goal: ${title}`} className="bg-card/70" />
    </form>
  );
}
