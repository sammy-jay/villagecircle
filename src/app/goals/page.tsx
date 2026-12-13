import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/dc/icons";
import { ParticipantShell } from "@/components/app/app-shell";
import { Card } from "@/components/app/feed";
import { participantPage } from "@/lib/participant-ctx";
import { goalsAndNotes, dueCheckIn } from "@/lib/insight";
import { upcomingEvents } from "@/lib/village";
import { stepAction, taskDoneAction } from "@/app/self-actions";
import { HEALTH_LABEL, SMART_PARTS, type GoalHealth } from "@/lib/domain/goals";
import { cn } from "@/lib/cn";
import { AddTask, DeleteGoal, GoalForm, TaskRow } from "./goal-forms";
import { RichText } from "@/components/app/rich-text";

export const metadata = { title: "My goals" };
export const dynamic = "force-dynamic";

/** Card and ring colours by how the goal is going. */
const LOOK: Record<GoalHealth, { card: string; ring: string; bar: string }> = {
  ON_TRACK: { card: "bg-mint text-mint-ink", ring: "rgb(var(--forest))", bar: "bg-forest" },
  COMPLETED: { card: "bg-mint text-mint-ink", ring: "rgb(var(--forest))", bar: "bg-forest" },
  NEEDS_ATTENTION: { card: "bg-butter text-butter-ink", ring: "rgb(var(--gold))", bar: "bg-gold" },
  NOT_STARTED: { card: "bg-blush text-blush-ink", ring: "rgb(var(--clay))", bar: "bg-clay" },
};
const DOT: Record<string, string> = { ON_TRACK: "bg-forest", NEEDS_ATTENTION: "bg-gold", NOT_STARTED: "bg-clay" };

const Ring = ({ pct, color, size = 64, label }: { pct: number; color: string; size?: number; label?: string }) => (
  <span className="flex shrink-0 items-center justify-center rounded-full" style={{ width: size, height: size, background: `conic-gradient(${color} 0 ${pct}%, rgb(var(--card) / .75) ${pct}% 100%)` }} role="img" aria-label={`${pct}% done`}>
    <span className="flex flex-col items-center justify-center rounded-full bg-card text-ink" style={{ width: size - 14, height: size - 14 }}>
      <span className={cn("font-display font-extrabold leading-none", size > 90 ? "text-[26px]" : "text-[15px]")}>{pct}%</span>
      {label && <span className="mt-0.5 text-[12px] text-stone">{label}</span>}
    </span>
  </span>
);

type Tab = "active" | "done" | "all";

/** D17 / P06 My goals: SMART goals with checklists, progress from tasks done, notes and next steps from calls. Only you and your guardian see it. */
export default async function Goals({ searchParams }: { searchParams: { tab?: string; add?: string; edit?: string } }) {
  const r = await participantPage({ allowPaused: true });
  if ("to" in r) redirect(r.to === "/login" ? "/login?next=/goals" : r.to);
  const [g, checkIn, events] = await Promise.all([goalsAndNotes(r.ctx.userId), dueCheckIn(r.ctx.userId), upcomingEvents(r.ctx.userId, 2)]);
  if (!g) redirect("/login");
  const tab: Tab = searchParams.tab === "done" ? "done" : searchParams.tab === "all" ? "all" : "active";
  const active = g.goals.filter((x) => x.health !== "COMPLETED"); const done = g.goals.filter((x) => x.health === "COMPLETED");
  const shown = tab === "active" ? active : tab === "done" ? done : g.goals;
  const editing = searchParams.edit ? g.goals.find((x) => x.id === searchParams.edit) : undefined;
  const panelOpen = searchParams.add === "1" || !!editing;
  const tabHref = (t: Tab) => (t === "active" ? "/goals" : `/goals?tab=${t}`);

  const aside = (
    <>
      {g.goals.length > 0 && (
        <Card className="p-[18px]">
          <h2 className="font-display text-[19px] font-extrabold leading-[1.12] tracking-[-.01em]">Goal progress</h2>
          <div className="mt-3 flex items-center gap-4">
            <Ring pct={g.summary.overall} color="rgb(var(--forest))" size={104} label="Overall" />
            <ul className="flex min-w-0 flex-1 flex-col gap-2 text-[13.5px]">
              {([["ON_TRACK", g.summary.onTrack], ["NEEDS_ATTENTION", g.summary.attention], ["NOT_STARTED", g.summary.notStarted]] as const).map(([k, n]) => (
                <li key={k} className="flex items-center gap-2"><span className={cn("size-2.5 shrink-0 rounded-full", DOT[k])} /><span className="flex-1">{HEALTH_LABEL[k]}</span><b>{n}</b></li>
              ))}
            </ul>
          </div>
        </Card>
      )}
      {checkIn && (
        <section className="flex flex-col gap-2.5 rounded-card bg-butter p-[18px] text-butter-ink">
          <h2 className="font-display text-[18px] font-extrabold">Your monthly check-in</h2>
          <p className="text-[13.5px]">A month ago you spoke with {checkIn.mentorFirst}. Two minutes, with the team.</p>
          <Link href="/goals/check-in" className="dc-btn dc-btn-soft h-11 bg-card">Open check-in</Link>
        </section>
      )}
      {g.nextUp.length > 0 && (
        <Card className="p-[18px]">
          <h2 className="font-display text-[18px] font-extrabold leading-[1.12] tracking-[-.01em]">Next up</h2>
          <ul className="mt-2.5 flex flex-col">
            {g.nextUp.map((t, i) => (
              <li key={t.id} className={cn("flex items-start gap-2.5 py-2.5", i > 0 && "border-t border-line")}>
                <form action={taskDoneAction}>
                  <input type="hidden" name="goalId" value={t.goalId} /><input type="hidden" name="taskId" value={t.id} /><input type="hidden" name="done" value="1" />
                  <button type="submit" role="checkbox" aria-checked={false} aria-label={`Mark done: ${t.text}`} className="mt-px flex size-[22px] items-center justify-center rounded-[7px] border-2 border-line bg-card hover:border-stone" />
                </form>
                <div className="min-w-0 flex-1"><p className="text-[14px] font-semibold leading-snug">{t.text}</p><p className="text-[12px] text-stone">Goal {t.goalNo}</p></div>
                {t.due && <span className="shrink-0 text-[12px] text-stone">{t.due.replace(/, \d{4}$/, "")}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {events.length > 0 && (
        <Card className="p-[18px]">
          <h2 className="font-display text-[18px] font-extrabold leading-[1.12] tracking-[-.01em]">Coming up</h2>
          <ul className="mt-2.5 flex flex-col gap-2.5">{events.map((e) => <li key={e.id} className="text-[14px]"><span className="block text-[12px] font-extrabold tracking-[.05em] text-stone">{e.month} {e.day}</span><Link href={`/village/events/${e.id}`} className="font-bold">{e.title}</Link></li>)}</ul>
        </Card>
      )}
    </>
  );

  return (
    <ParticipantShell ctx={{ name: r.ctx.name, openCount: r.ctx.openCount, unread: r.ctx.unread }} aside={aside} phone={{ back: "/me", title: "My goals" }}>
      <div className="max-lg:hidden"><h1 className="font-display text-[40px] font-extrabold leading-[1.12] tracking-[-.01em]">My goals</h1><p className="mt-1 text-[16px] text-bark">Set SMART goals, track your progress, and take action with clear next steps. Only you{r.ctx.minor ? " and your guardian" : ""} can see this page.</p></div>
      <h1 className="sr-only lg:hidden">My goals</h1>

      <div className="flex items-end justify-between gap-3 border-b border-line">
        <nav aria-label="Goals" className="-mb-px flex gap-1 overflow-x-auto">
          {([["active", `My goals (${active.length})`], ["done", `Completed (${done.length})`], ["all", "All goals"]] as const).map(([t, l]) => (
            <Link key={t} href={tabHref(t)} aria-current={tab === t ? "page" : undefined} className={cn("whitespace-nowrap border-b-[3px] px-3 pb-2.5 pt-1 text-[14.5px] font-bold", tab === t ? "border-forest text-ink" : "border-transparent text-stone hover:text-ink")}>{l}</Link>
          ))}
        </nav>
        <Link href="/goals?add=1" scroll={false} className="dc-btn dc-btn-forest mb-2 h-11 shrink-0 px-4 text-[14.5px]"><Icon name="plus" size={17} />Add goal</Link>
      </div>

      {shown.length > 0 ? (
        <div className="flex flex-col gap-3">
          {shown.map((x, i) => {
            const look = LOOK[x.health];
            return (
              <details key={x.id} open={i < 2} className={cn("group rounded-card", look.card)}>
                <summary className="flex cursor-pointer list-none items-center gap-3.5 p-4 lg:p-5 [&::-webkit-details-marker]:hidden">
                  <Ring pct={x.pct} color={look.ring} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[18px] font-extrabold leading-[1.15] text-ink lg:text-[19px]">{x.statement}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5" aria-label="SMART parts filled in">
                      {[...SMART_PARTS.map((p): { l: string; name: string; on: boolean; text: string } => ({ l: p.letter, name: p.label, on: x.filled[p.letter], text: x.smart[p.key] })), { l: "T", name: "Time-bound", on: x.filled.T, text: x.target ? `By ${x.target}` : "" }].map((c) => (
                        <span key={c.l} title={c.on ? `${c.name}: ${c.text}` : `${c.name}: not filled in yet`} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px]", c.on ? "bg-card text-ink" : "bg-card/40 text-ink/50")}><b>{c.l}</b>{c.name}</span>
                      ))}
                    </div>
                    <p className="mt-1.5 flex items-center gap-1.5 text-[13px]"><Icon name="calendar" size={14} />{x.target ? `Target: ${x.target}` : "No target date"}<span className="opacity-70">· {HEALTH_LABEL[x.health]}</span></p>
                  </div>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card/70 text-ink"><Icon name="chevronDown" size={18} className="transition-transform group-open:rotate-180" /></span>
                </summary>
                <div className="mx-3 mb-3 flex flex-col gap-3 rounded-[20px] bg-card p-4 text-ink lg:mx-4 lg:mb-4">
                  <div className="flex items-center gap-2">
                    <h3 className="flex-1 text-[15px] font-extrabold">Checklist ({x.done} of {x.tasks.length})</h3>
                    <Link href={`/goals?edit=${x.id}`} scroll={false} aria-label={`Edit goal: ${x.statement}`} title="Edit goal" className="flex size-8 items-center justify-center rounded-full text-stone hover:bg-sand hover:text-ink"><Icon name="pencil" size={15} /></Link>
                    <DeleteGoal id={x.id} title={x.statement} />
                  </div>
                  <div className="flex flex-col gap-4 lg:flex-row">
                    <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                      {x.tasks.length ? <ul className="flex flex-col gap-2">{x.tasks.map((t) => <TaskRow key={t.id} goalId={x.id} t={t} />)}</ul>
                        : <p className="text-[14px] text-bark">No tasks yet. Break this goal into a few small steps, and your progress will follow.</p>}
                      <AddTask goalId={x.id} />
                    </div>
                    <div className="flex shrink-0 flex-col gap-1.5 lg:w-[170px] lg:border-l lg:border-line lg:pl-4">
                      <p className="text-[14px] font-extrabold">Progress</p>
                      <p className="text-[13px] text-stone">{x.tasks.length ? `${x.done} of ${x.tasks.length} tasks` : "Add tasks to track it"}</p>
                      <div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-sand"><div className={cn("h-full rounded-full", look.bar)} style={{ width: `${x.pct}%` }} /></div><span className="text-[12.5px] font-bold">{x.pct}%</span></div>
                    </div>
                  </div>
                  {SMART_PARTS.some((p) => x.smart[p.key]) && (
                    <details className="rounded-[14px] bg-sand px-3.5 py-2.5 text-[14px]">
                      <summary className="cursor-pointer text-[13px] font-bold text-bark">Your SMART plan</summary>
                      <dl className="mt-2 flex flex-col gap-1.5">{SMART_PARTS.filter((p) => x.smart[p.key]).map((p) => <div key={p.key}><dt className="inline font-bold">{p.label}: </dt><dd className="inline">{x.smart[p.key]}</dd></div>)}</dl>
                    </details>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      ) : (
        <Card className="flex flex-col items-start gap-3 p-5">
          <p className="text-[15px] font-bold">{tab === "done" ? "No completed goals yet" : "No goals yet"}</p>
          <p className="text-[14px] text-bark">{tab === "done" ? "Tick off every task in a goal and it moves here." : "Start with one SMART goal and break it into a few tasks. Your next call can suggest one too."}</p>
          {tab !== "done" && <Link href="/goals?add=1" scroll={false} className="dc-btn dc-btn-forest h-11 px-4 text-[14.5px]"><Icon name="plus" size={17} />Add goal</Link>}
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[21px] font-extrabold leading-[1.12] tracking-[-.01em]">Notes from your calls</h2>
        {g.notes.length ? g.notes.map((n) => (
          <Card key={n.askId} className="flex flex-col gap-3 p-5">
            <div><p className="font-display text-[18px] font-extrabold leading-[1.15]">{n.title}</p><p className="text-[13px] text-stone">{n.when}</p></div>
            {n.notes && <div className="text-bark"><RichText body={n.notes} size="sm" inherit /></div>}
            {n.steps.length > 0 && (
              <div>
                <p className="text-[12px] font-extrabold tracking-[.05em] text-stone">NEXT STEPS</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {n.steps.map((s, i) => (
                    <li key={i}>
                      <form action={stepAction} className="flex items-start gap-3">
                        <input type="hidden" name="askId" value={n.askId} /><input type="hidden" name="index" value={i} /><input type="hidden" name="done" value={s.done ? "0" : "1"} />
                        <button type="submit" aria-pressed={s.done} aria-label={s.done ? `Mark not done: ${s.text}` : `Mark done: ${s.text}`} className={cn("mt-px flex size-[26px] shrink-0 items-center justify-center rounded-check border-2", s.done ? "border-forest bg-forest text-forest-ink" : "border-line bg-card")}>{s.done && <Icon name="check" size={15} strokeWidth={3} />}</button>
                        <span className={cn("text-[15px] leading-[1.45]", s.done && "text-stone line-through")}>{s.text}</span>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Link href={`/asks/${n.askId}`} className="text-[13.5px] font-bold text-clay">Open this Ask</Link>
          </Card>
        )) : <Card className="p-5"><p className="font-bold">Notes from your conversations will appear here</p><p className="mt-1 text-[14px] text-bark">After each conversation your mentor can leave you a summary and next steps.</p></Card>}
      </section>
      <div className="flex flex-col gap-4 lg:hidden">{aside}</div>

      {panelOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-end lg:items-stretch">
          <Link href={tab === "active" ? "/goals" : tabHref(tab)} scroll={false} aria-label="Close" className="absolute inset-0 bg-[rgba(20,16,10,.45)]" />
          <div role="dialog" aria-modal="true" aria-labelledby="goal-panel" className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-[30px] bg-card px-5 pb-8 pt-4 shadow-[0_-20px_60px_rgba(0,0,0,.25)] lg:m-3 lg:max-h-none lg:w-[440px] lg:rounded-[28px] lg:p-6">
            <span className="mx-auto mb-3 block h-[5px] w-11 rounded-[3px] bg-line lg:hidden" aria-hidden="true" />
            <div className="mb-4 flex items-center justify-between">
              <h2 id="goal-panel" className="font-display text-[24px] font-extrabold leading-[1.12] tracking-[-.01em]">{editing ? "Edit goal" : "Add goal"}</h2>
              <Link href={tab === "active" ? "/goals" : tabHref(tab)} scroll={false} aria-label="Close" className="flex size-10 items-center justify-center rounded-full bg-sand"><Icon name="x" size={20} /></Link>
            </div>
            <GoalForm goal={editing ? { id: editing.id, statement: editing.statement, targetIso: editing.targetIso, smart: editing.smart } : undefined} />
          </div>
        </div>
      )}
    </ParticipantShell>
  );
}
