import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/dc/icons";
import { AdminHead, AdminShell } from "@/components/app/admin-shell";
import { Note, Panel, PanelHead, Person, Pill, Table, Td, day, toneClass, type Tone } from "@/components/app/admin-kit";
import { adminPage } from "@/lib/admin-ctx";
import { buildInsights, type Insights, type MentorRow } from "@/lib/admin-insights";
import { buildReport, type Report } from "@/lib/admin-reports";
import { NEW_MENTOR_GRACE_DAYS, OUTCOME_LABEL, RANGE_DAYS, RANGE_LABEL, TABS, toRange, toTab, type Delta, type Month, type RangeDays, type Tab } from "@/lib/domain/reports";
import { TYPE_LABEL } from "@/lib/admin-village";
import { cn } from "@/lib/cn";
import { ColumnChart, LineChart, OutcomeBar, type Part } from "./charts";
import { NudgeButton, RangeMenu } from "./controls";

export const metadata = { title: "Reports & Insights" };
export const dynamic = "force-dynamic";

const NOTE_TONE = { "Short of mentors": "blush", Balanced: "mint", "Plenty of hours": "butter" } as const;
const PART_LOOK: Record<string, [string, string]> = { COMPLETED: ["var(--viz-1)", "#FFFFFF"], RESCHEDULED: ["var(--viz-2)", "#FFFFFF"], CANCELLED: ["var(--viz-3)", "var(--viz-on-3)"], MISSED: ["var(--viz-4)", "#FFFFFF"] };
const ACTIVITY = "Activity means answering an Ask, a message, a call held, sharing a resource, or updating their profile or availability.";
const longMonth = (m: Month) => { const [y, mo] = m.key.split("-").map(Number); return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(Date.UTC(y!, mo! - 1, 1))); };
const when = (d: Date) => day(d, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const n = (x: number) => x.toLocaleString("en-US");

/** A4 Reports & Insights: what happened on the platform, how the team is doing, and where a hand is needed. Counts first; names only in the two action lists, for roles that may see people. */
export default async function Reports({ searchParams }: { searchParams: { range?: string; tab?: string } }) {
  const r = await adminPage("/admin/reports");
  if ("to" in r) redirect(r.to);
  const range = toRange(searchParams.range ?? 30);
  const tab = toTab(searchParams.tab);
  const [ins, rep] = await Promise.all([buildInsights(range), tab === "mentors" || tab === "people" ? buildReport(range, "") : Promise.resolve(null)]);
  const perms = r.ctx.perms;
  const see = { mentors: perms.includes("applications.view"), people: perms.includes("asks.view"), nudge: perms.includes("mentors.nudge"), export: perms.includes("reports.export"), library: perms.includes("library.review") };
  const href = (o: { tab?: Tab; range?: RangeDays } = {}) => {
    const q = new URLSearchParams(); const t = o.tab ?? tab, d = o.range ?? range;
    if (t !== "overview") q.set("tab", t); if (d !== 30) q.set("range", String(d));
    const s = q.toString(); return `/admin/reports${s ? `?${s}` : ""}`;
  };
  const right = (
    <div className="flex flex-wrap items-center gap-2">
      <RangeMenu value={range} label={ins.rangeLabel} text={ins.rangeText} options={RANGE_DAYS.map((d) => ({ days: d, label: RANGE_LABEL[d], href: href({ range: d }) }))} />
      {see.export && <a href={`/admin/reports/export${range !== 30 ? `?range=${range}` : ""}`} className="dc-btn dc-btn-primary h-12"><Icon name="download" size={18} />Export report</a>}
    </div>
  );
  return (
    <AdminShell ctx={r.ctx} phone={{ title: "Reports" }}>
      <AdminHead eyebrow="Reports" title="Reports & Insights" sub="Understand platform activity, team performance, and where action is needed." right={right} />
      <nav aria-label="Report sections" className="-mx-5 flex gap-[22px] overflow-x-auto border-b border-line px-5 [scrollbar-width:none] lg:mx-0 lg:px-0">
        {TABS.map(([t, label]) => (
          <Link key={t} href={href({ tab: t })} aria-current={t === tab ? "page" : undefined}
            className={cn("-mb-px shrink-0 border-b-2 pb-[13px] text-[15px]", t === tab ? "border-clay font-bold text-ink" : "border-transparent font-medium text-stone hover:text-ink")}>{label}</Link>
        ))}
      </nav>
      {tab === "overview" && <Overview ins={ins} see={see} href={href} />}
      {tab === "mentors" && <MentorsTab ins={ins} rep={rep!} see={see} />}
      {tab === "appointments" && <AppointmentsTab ins={ins} see={see} />}
      {tab === "content" && <ContentTab ins={ins} see={see} />}
      {tab === "people" && <PeopleTab ins={ins} rep={rep!} />}
    </AdminShell>
  );
}

type See = { mentors: boolean; people: boolean; nudge: boolean; export: boolean; library: boolean };

/* ───────── Pieces ───────── */

function DeltaLine({ d, className }: { d: Delta | null; className?: string }) {
  if (!d) return null;
  const icon: IconName = d.dir === "new" ? "sparkle" : d.dir === "flat" ? "minus" : "arrowRight";
  return (
    <span className={cn("mt-1.5 flex items-start gap-1 text-[12.5px] font-bold leading-tight", d.good === null ? "text-stone" : d.good ? "text-forest" : "text-clay", className)}>
      <Icon name={icon} size={14} strokeWidth={2.4} className={cn("mt-px shrink-0", d.dir === "up" ? "-rotate-90" : d.dir === "down" ? "rotate-90" : undefined)} />
      {/* keep "30 days" together so it never breaks mid-phrase */}
      <span>{d.text.replace(/ (\S+ \S+)$/, (_, s: string) => ` ${s.replace(" ", " ")}`)}</span>
    </span>
  );
}

function Kpi({ icon, tone, label, value, sub, d, extra }: { icon: IconName; tone: Tone; label: string; value: ReactNode; sub?: ReactNode; d: Delta | null; extra?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-[22px] border border-line bg-card p-4 lg:p-5">
      <div className="flex items-center gap-2.5">
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", toneClass(tone))}><Icon name={icon} size={18} /></span>
        <span className="text-[13.5px] font-bold leading-tight text-bark">{label}</span>
      </div>
      <span className="mt-3 font-display text-[34px] font-extrabold leading-none lg:text-[38px]">{value}</span>
      {sub && <span className="mt-1 text-[12.5px] leading-snug text-stone">{sub}</span>}
      <DeltaLine d={d} />
      {extra}
    </div>
  );
}

function Hidden({ children }: { children: ReactNode }) {
  return <p className="rounded-[14px] bg-sand px-4 py-3 text-[14px] text-bark">{children}</p>;
}

function outcomeParts(ins: Insights): Part[] {
  return ins.outcomes.map((o) => ({ key: o.key, label: OUTCOME_LABEL[o.key], n: o.n, color: PART_LOOK[o.key]![0], ink: PART_LOOK[o.key]![1] }));
}
function Outcomes({ ins }: { ins: Insights }) {
  const total = ins.outcomes.reduce((a, o) => a + o.n, 0);
  const m = ins.kpi.missed;
  return (
    <OutcomeBar title="Appointment outcomes" sub="Every booked call that was held, moved, called off or missed in the period." parts={outcomeParts(ins)} total={total} totalLabel={total === 1 ? "booked call" : "booked calls"}
      footer={m.noShow !== null ? <p className="mt-4 border-t border-line pt-3 text-[13.5px] text-bark">No-show rate <b className="text-ink">{m.noShow}%</b> of calls that were due.<DeltaLine d={m.noShowD} /></p> : undefined} />
  );
}

function ActiveMentors({ ins, href }: { ins: Insights; href?: string }) {
  const nudge = ins.kpi.inactive.n;
  const cols = ins.activeByMonth.map((a, i) => ({ label: a.month.label, long: longMonth(a.month), n: a.n, note: i === ins.activeByMonth.length - 1 ? "month to date" : undefined }));
  return (
    <ColumnChart title="Mentor activity" sub="Approved mentors with any activity in each month." cols={cols} unit={["active mentor", "active mentors"]}
      aside={href && nudge > 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-[18px] bg-blush px-4 py-3 text-blush-ink">
          <span><b className="block font-display text-[28px] leading-none">{n(nudge)}</b><span className="text-[13px] font-semibold">{nudge === 1 ? "mentor needs" : "mentors need"} a nudge</span></span>
          <Link href={href} className="whitespace-nowrap text-[13.5px] font-bold underline-offset-2 hover:underline">View mentors ›</Link>
        </div>
      ) : undefined} />
  );
}

function Growth({ ins }: { ins: Insights }) {
  return (
    <LineChart title="Platform growth" sub="Accounts at the end of each month. Mentors include applicants." labels={ins.growth.map((g) => g.month.label)} longLabels={ins.growth.map((g) => longMonth(g.month))}
      series={[{ key: "p", label: "Total profiles", color: "var(--viz-2)", values: ins.growth.map((g) => g.profiles) }, { key: "m", label: "Total mentors", color: "var(--viz-1)", values: ins.growth.map((g) => g.mentors) }]} />
  );
}

const lastSeen = (m: MentorRow) => (m.lastActive ? day(m.lastActive) : "Never");
function NudgeList({ rows, see, limit }: { rows: MentorRow[]; see: See; limit?: number }) {
  const list = rows.filter((m) => m.inactive).sort((a, b) => b.daysInactive - a.daysInactive).slice(0, limit ?? 1000);
  if (!list.length) return <Hidden>Every approved mentor has been active in the period.</Hidden>;
  if (!see.mentors) return <Hidden>{n(rows.filter((m) => m.inactive).length)} mentors had no activity. Names are hidden for your team role.</Hidden>;
  return (
    <ul className="divide-y divide-line" aria-label="Mentors with no activity in the period, longest first">
      {list.map((m, i) => (
        <li key={m.userId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <div className="min-w-[180px] flex-1"><Person name={m.name} sub={m.expertise} tone={(["butter", "mint", "blush"] as const)[i % 3]} size={38} /></div>
          <div className="text-right">
            <b className="block whitespace-nowrap text-[14.5px] text-clay">{n(m.daysInactive)} {m.daysInactive === 1 ? "day" : "days"} inactive</b>
            <span className="block whitespace-nowrap text-[12.5px] text-stone">{m.lastActive ? `Last active ${lastSeen(m)}` : "No activity since joining"}</span>
          </div>
          {see.nudge && <div className="ml-auto"><NudgeButton userId={m.userId} name={m.name} nudgedOn={m.canNudge ? null : m.lastNudge ? day(m.lastNudge) : null} /></div>}
        </li>
      ))}
    </ul>
  );
}

function MissedList({ ins, see, limit }: { ins: Insights; see: See; limit?: number }) {
  const list = ins.missed.slice(0, limit ?? 1000);
  if (!list.length) return <Hidden>No calls were missed in the period.</Hidden>;
  if (!see.people) return <Hidden>{n(ins.missed.length)} calls were missed. Names are hidden for your team role.</Hidden>;
  return (
    <ul className="divide-y divide-line" aria-label="Missed calls in the period, latest first">
      {list.map((m) => (
        <li key={`${m.askId}-${m.at.getTime()}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <div className="min-w-[180px] flex-1">
            <Link href={`/admin/asks/${m.askId}`} className="block text-[15px] font-bold hover:underline">{m.participant}</Link>
            <span className="block text-[12.5px] text-stone">with {m.mentor} · marked missed {when(m.at)}</span>
          </div>
          <div className="ml-auto text-right"><Pill tone="blush" icon="alert">Missed</Pill><span className="mt-1 block text-[12px] text-stone">{m.who}</span></div>
        </li>
      ))}
    </ul>
  );
}

function ContentRows({ ins }: { ins: Insights }) {
  const icons: IconName[] = ["doc", "book", "refresh", "calendar"];
  const tones: Tone[] = ["mint", "butter", "sand", "blush"];
  return (
    <ul className="divide-y divide-line">
      {ins.content.map((c, i) => (
        <li key={c.label} className="flex items-start gap-3 py-3">
          <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", toneClass(tones[i]!))}><Icon name={icons[i]!} size={18} /></span>
          <span className="min-w-0 flex-1"><b className="block text-[15px]">{c.label}</b><span className="block text-[12.5px] text-stone">{c.sub}</span><DeltaLine d={c.d} className="text-[12px]" /></span>
          <b className="shrink-0 font-display text-[26px] leading-none">{n(c.n)}</b>
        </li>
      ))}
    </ul>
  );
}

function Takeaways({ ins }: { ins: Insights }) {
  return (
    <ul className="flex flex-col gap-3">
      {ins.takeaways.map((t) => (
        <li key={t.text} className="flex items-start gap-3 text-[14.5px] leading-snug">
          <span className={cn("mt-px flex size-6 shrink-0 items-center justify-center rounded-full", t.tone === "good" ? "bg-mint text-mint-ink" : "bg-butter text-butter-ink")}>
            <Icon name={t.tone === "good" ? "check" : "info"} size={14} strokeWidth={2.6} />
          </span>
          <span><span className="sr-only">{t.tone === "good" ? "Going well: " : "Worth a look: "}</span>{t.text}</span>
        </li>
      ))}
    </ul>
  );
}

/* ───────── Tabs ───────── */

function Overview({ ins, see, href }: { ins: Insights; see: See; href: (o?: { tab?: Tab }) => string }) {
  const k = ins.kpi;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi icon="users" tone="mint" label="New profiles" value={n(k.newProfiles.n)} d={k.newProfiles.d} />
        <Kpi icon="calendar" tone="butter" label="Appointments booked" value={n(k.booked.n)} d={k.booked.d} />
        <Kpi icon="alert" tone="blush" label="Appointments missed" value={n(k.missed.n)} sub={k.missed.noShow !== null ? `No-show rate ${k.missed.noShow}%` : "No calls were due"} d={k.missed.d} />
        <Kpi icon="clock" tone="sand" label="Mentors inactive" value={n(k.inactive.n)} sub={`No activity in the ${ins.rangeLabel.toLowerCase()}, of ${n(k.inactive.of)} approved`} d={k.inactive.d} />
        <Kpi icon="book" tone="mint" label="New articles published" value={n(k.articles.n)} d={k.articles.d} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3 [&>*]:min-w-0">
        <Panel><Outcomes ins={ins} /></Panel>
        <Panel><ActiveMentors ins={ins} href={href({ tab: "mentors" })} /></Panel>
        <Panel><Growth ins={ins} /></Panel>
      </div>
      <div className="grid gap-4 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel>
          <PanelHead title={`Mentors to nudge (${n(k.inactive.n)})`} href={k.inactive.n ? href({ tab: "mentors" }) : undefined} link="View all mentors" />
          <NudgeList rows={ins.mentors} see={see} limit={5} />
        </Panel>
        <Panel>
          <PanelHead title={`Recent missed appointments (${n(ins.missed.length)})`} href={ins.missed.length > 5 ? href({ tab: "appointments" }) : undefined} link="View all" />
          <MissedList ins={ins} see={see} limit={5} />
        </Panel>
      </div>
      <div className="grid gap-4 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel>
          <PanelHead title="Content & resources" href={href({ tab: "content" })} link="Details" />
          <ContentRows ins={ins} />
        </Panel>
        <Panel>
          <PanelHead title="Key takeaways" />
          <Takeaways ins={ins} />
        </Panel>
      </div>
      <p className="text-[13px] text-stone">Changes compare the {ins.rangeLabel.toLowerCase()} with the {ins.priorLabel}. {ACTIVITY}</p>
    </>
  );
}

function MentorsTab({ ins, rep, see }: { ins: Insights; rep: Report; see: See }) {
  const active = ins.mentors.filter((m) => m.activeInPeriod).length;
  const isNew = (m: MentorRow) => !m.activeInPeriod && !m.inactive;
  const short = rep.areas.filter((a) => a.note === "Short of mentors").map((a) => a.name);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon="users" tone="mint" label="Approved mentors" value={n(ins.mentors.length)} d={null} />
        <Kpi icon="check" tone="mint" label="Active in the period" value={n(active)} sub={ins.mentors.length ? `${Math.round((active / ins.mentors.length) * 100)}% of approved mentors` : undefined} d={null} />
        <Kpi icon="clock" tone="blush" label="No activity" value={n(ins.kpi.inactive.n)} d={ins.kpi.inactive.d} />
        <Kpi icon="sparkle" tone="butter" label="New, settling in" value={n(ins.mentors.filter(isNew).length)} sub={`Joined in the last ${NEW_MENTOR_GRACE_DAYS} days`} d={null} />
      </div>
      <Panel><ActiveMentors ins={ins} /></Panel>
      <Panel>
        <PanelHead title={`Mentors to nudge (${n(ins.kpi.inactive.n)})`} />
        <NudgeList rows={ins.mentors} see={see} />
      </Panel>
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[21px] font-extrabold lg:text-[23px]">All approved mentors</h2>
        {!see.mentors ? <Hidden>Names are hidden for your team role.</Hidden> : ins.mentors.length === 0 ? <Hidden>No approved mentors yet.</Hidden> : (
          <Table minWidth={860} caption="All approved mentors, in name order" head={["Mentor", "Last activity", "Asks answered", "Calls held", "Hours this month", "Status"]}>
            {ins.mentors.map((m, i) => (
              <tr key={m.userId}>
                <Td><Person name={m.name} sub={m.expertise} tone={(["butter", "mint", "blush"] as const)[i % 3]} size={38} /></Td>
                <Td className="whitespace-nowrap text-bark">{lastSeen(m)}</Td>
                <Td className="tabular-nums">{n(m.responses)}</Td>
                <Td className="tabular-nums">{n(m.held)}</Td>
                <Td className="whitespace-nowrap tabular-nums">{m.hoursGiven} of {m.monthlyHours} h</Td>
                <Td>{m.inactive ? <Pill tone="blush">No activity</Pill> : isNew(m) ? <Pill tone="butter">New</Pill> : <Pill tone="mint" icon="check">Active</Pill>}</Td>
              </tr>
            ))}
          </Table>
        )}
        <p className="text-[13px] text-stone">Listed by name, never ranked. Asks answered and calls held count the {ins.rangeLabel.toLowerCase()}. {ACTIVITY}</p>
      </section>
      <Panel className="vc-viz">
        <PanelHead title="Demand and supply by area of expertise" />
        <div className="flex gap-4 text-[12.5px] font-semibold text-bark"><span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded" style={{ background: "var(--viz-4)" }} />Demand (Asks)</span><span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded" style={{ background: "var(--viz-2)" }} />Supply (mentor hours a month)</span></div>
        {rep.areas.length ? (
          <ul className="mt-2 divide-y divide-line">
            {rep.areas.map((a) => (
              <li key={a.code} className="py-3">
                <div className="flex items-center justify-between gap-2"><b className="text-[15px]">{a.name}</b><Pill tone={NOTE_TONE[a.note as keyof typeof NOTE_TONE] ?? "sand"}>{a.note}</Pill></div>
                <div className="mt-2 flex flex-col gap-[2px]" aria-hidden="true">
                  <div className="flex items-center gap-2"><span className="h-2.5 rounded-r-[4px]" style={{ width: `${Math.max(2, a.demandBar * 0.85)}%`, background: "var(--viz-4)" }} /><span className="text-[12px] font-bold">{a.demand}</span></div>
                  <div className="flex items-center gap-2"><span className="h-2.5 rounded-r-[4px]" style={{ width: `${Math.max(2, a.supplyBar * 0.85)}%`, background: "var(--viz-2)" }} /><span className="text-[12px] font-bold">{a.supply}</span></div>
                </div>
                <span className="sr-only">{a.demand} Asks, {a.supply} mentor hours a month.</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-[14.5px] text-bark">No Asks in this period yet.</p>}
      </Panel>
      {short.length > 0 && <Note tone="blush" icon="trend"><b>Short of mentors:</b> {short.join(", ")} {short.length === 1 ? "has" : "have"} more Asks than mentor hours. Invite mentors in these areas first.</Note>}
    </>
  );
}

function AppointmentsTab({ ins, see }: { ins: Insights; see: See }) {
  const o = (k: string) => ins.outcomes.find((x) => x.key === k)!;
  const k = ins.kpi;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi icon="calendar" tone="butter" label="Booked" value={n(k.booked.n)} d={k.booked.d} />
        <Kpi icon="check" tone="mint" label="Completed" value={n(o("COMPLETED").n)} d={null} sub={`${n(o("COMPLETED").prev)} in ${ins.priorLabel}`} />
        <Kpi icon="refresh" tone="sand" label="Rescheduled" value={n(o("RESCHEDULED").n)} d={null} sub={`${n(o("RESCHEDULED").prev)} in ${ins.priorLabel}`} />
        <Kpi icon="x" tone="sand" label="Cancelled" value={n(o("CANCELLED").n)} d={null} sub={`${n(o("CANCELLED").prev)} in ${ins.priorLabel}`} />
        <Kpi icon="alert" tone="blush" label="Missed" value={n(k.missed.n)} d={k.missed.d} sub={k.missed.noShow !== null ? `No-show rate ${k.missed.noShow}%` : undefined} />
      </div>
      <Panel><Outcomes ins={ins} /></Panel>
      <Panel>
        <PanelHead title={`Missed appointments (${n(ins.missed.length)})`} />
        <MissedList ins={ins} see={see} />
      </Panel>
      <p className="text-[13px] text-stone">Booked counts the calls given a time in the period. Outcomes count what became of booked calls in the period, whenever they were booked. The no-show rate is missed calls out of calls that were due (held or missed).</p>
    </>
  );
}

function ContentTab({ ins, see }: { ins: Insights; see: See }) {
  const icons: IconName[] = ["doc", "book", "refresh", "calendar"];
  const tones: Tone[] = ["mint", "butter", "sand", "blush"];
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ins.content.map((c, i) => <Kpi key={c.label} icon={icons[i]!} tone={tones[i]!} label={c.label} value={n(c.n)} sub={c.sub} d={c.d} />)}
      </div>
      {ins.pendingResources > 0 && (
        <Note tone="butter" icon="inbox">
          <b>{n(ins.pendingResources)} {ins.pendingResources === 1 ? "resource is" : "resources are"} waiting for review.</b> {see.library ? <Link href="/admin/library" className="font-bold underline">Open the library queue ›</Link> : "A reviewer will look at them."}
        </Note>
      )}
      <Panel>
        <PanelHead title="Published in the period" href={see.library ? "/admin/library" : undefined} link="Library" />
        {ins.recentResources.length ? (
          <ul className="divide-y divide-line">
            {ins.recentResources.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0"><b className="block truncate text-[15px]">{x.title}</b><span className="text-[12.5px] text-stone">{TYPE_LABEL[x.type as keyof typeof TYPE_LABEL] ?? x.type}</span></span>
                <span className="shrink-0 text-[13.5px] text-bark">{day(x.at)}</span>
              </li>
            ))}
          </ul>
        ) : <Hidden>Nothing new was published in the period.</Hidden>}
      </Panel>
    </>
  );
}

function PeopleTab({ ins, rep }: { ins: Insights; rep: Report }) {
  const stateMax = Math.max(1, ...rep.byState.map((s) => s.n));
  const tones: Tone[] = ["mint", "butter", "blush"];
  const icons: IconName[] = ["graduation", "users", "shield"];
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ins.people.map((p, i) => <Kpi key={p.label} icon={icons[i]!} tone={tones[i]!} label={`New ${p.label.toLowerCase()}`} value={n(p.n)} d={p.d} />)}
        <Kpi icon="message" tone="sand" label="Asks submitted" value={n(ins.asks.submitted)} d={ins.asks.d} sub={rep.matchedPct !== null ? `${rep.matchedPct}% matched to a mentor` : undefined} />
      </div>
      <Panel><Growth ins={ins} /></Panel>
      <Panel className="vc-viz">
        <PanelHead title="Asks by stage" />
        {rep.byState.length ? (
          <ul className="flex flex-col gap-2.5">{rep.byState.map((s) => <li key={s.state} className="grid grid-cols-[minmax(120px,180px)_1fr_40px] items-center gap-3 text-[14.5px]"><span>{s.label}</span><span className="h-2.5"><span className="block h-full rounded-r-[4px]" style={{ width: `${Math.max(2, (s.n / stateMax) * 100)}%`, background: "var(--viz-2)" }} /></span><b className="text-right tabular-nums">{s.n}</b></li>)}</ul>
        ) : <Hidden>No Asks were submitted in the period.</Hidden>}
      </Panel>
    </>
  );
}
