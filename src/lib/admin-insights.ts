import type { Role } from "@prisma/client";
import { db } from "./db";
import { expertiseLabel } from "./domain/expertise";
import { shortName } from "./domain/views";
import {
  OUTCOMES, PRIOR_LABEL, RANGE_LABEL, canNudge, daysSince, delta, isInactive, latest, missedBy, monthIndex, monthsFor, outcomeOf, periodFor, ppDelta, rangeText, rate, takeaways,
  type Delta, type Month, type Outcome, type RangeDays,
} from "./domain/reports";

/**
 * A4 Reports & Insights. Everything is counted from records that already exist: accounts, the Ask history
 * (every booked call leaves SCHEDULED exactly once), mentors' own actions, the library and events.
 * Names are only returned for the two "needs action" lists; the page decides whether the viewer may see them.
 */

const PEOPLE: Role[] = ["PARTICIPANT", "MENTOR", "GUARDIAN"];
const DAY = 86_400_000;

export interface MentorRow {
  userId: string; name: string; expertise: string; joinedAt: Date; lastActive: Date | null; daysInactive: number;
  activeInPeriod: boolean; inactive: boolean; held: number; responses: number; hoursGiven: number; monthlyHours: number;
  lastNudge: Date | null; canNudge: boolean;
}
export interface MissedRow { askId: string; at: Date; participant: string; mentor: string; mentorUserId: string; who: string }
export interface Insights {
  range: RangeDays; rangeLabel: string; priorLabel: string; rangeText: string; months: Month[];
  kpi: {
    newProfiles: { n: number; d: Delta };
    booked: { n: number; d: Delta };
    missed: { n: number; d: Delta; noShow: number | null; noShowD: Delta | null };
    inactive: { n: number; d: Delta; of: number };
    articles: { n: number; d: Delta };
  };
  outcomes: { key: Outcome; n: number; prev: number }[];
  noShowPrev: number | null;
  activeByMonth: { month: Month; n: number }[];
  growth: { month: Month; profiles: number; mentors: number }[];
  mentors: MentorRow[];
  missed: MissedRow[];
  content: { label: string; sub: string; n: number; d: Delta }[];
  pendingResources: number;
  recentResources: { id: string; title: string; type: string; at: Date }[];
  people: { label: string; n: number; d: Delta }[];
  asks: { submitted: number; d: Delta };
  takeaways: { text: string; tone: "good" | "watch" }[];
}

export async function buildInsights(range: RangeDays, now = new Date()): Promise<Insights> {
  const p = periodFor(range, now);
  const months = monthsFor(range, now);
  const from = new Date(Math.min(p.prevSince.getTime(), months[0]!.start.getTime()));
  const prior = PRIOR_LABEL[range];
  const inCur = (d: Date) => d >= p.since && d <= p.until;
  const inPrev = (d: Date) => d >= p.prevSince && d < p.since;
  const split = <T,>(rows: T[], at: (r: T) => Date) => [rows.filter((r) => inCur(at(r))).length, rows.filter((r) => inPrev(at(r))).length] as const;

  const mentorProfiles = await db.mentorProfile.findMany({
    where: { verification: "APPROVED", user: { status: { notIn: ["SUSPENDED", "CLOSED"] } } },
    select: { id: true, userId: true, createdAt: true, primaryExpertise: true, monthlyHours: true, hoursGivenThisMonth: true, user: { select: { name: true } } },
  });
  const mIds = mentorProfiles.map((m) => m.id), uIds = mentorProfiles.map((m) => m.userId);
  const userOf = new Map(mentorProfiles.map((m) => [m.id, m.userId]));

  const [users, usersBefore, mentorsBefore, history, steps, msgs, acts, moves, held, contributed, lastSteps, lastMsgs, lastActs, lastMoves, lastHeld, lastContrib, nudges, resources, reviewed, events, pending, asks] = await Promise.all([
    db.user.findMany({ where: { createdAt: { gte: from }, roles: { hasSome: PEOPLE } }, select: { roles: true, createdAt: true } }),
    db.user.count({ where: { createdAt: { lt: months[0]!.start }, roles: { hasSome: PEOPLE } } }),
    db.user.count({ where: { createdAt: { lt: months[0]!.start }, roles: { has: "MENTOR" } } }),
    db.askStateChange.findMany({ where: { createdAt: { gte: p.prevSince }, OR: [{ to: "SCHEDULED" }, { from: "SCHEDULED" }] }, select: { askId: true, from: true, to: true, note: true, createdAt: true } }),
    // Mentor activity inside the window: answering an Ask, a message, their own logged actions, a call held, a resource shared.
    db.shortlistEntry.findMany({ where: { mentorId: { in: mIds }, respondedAt: { gte: from } }, select: { mentorId: true, respondedAt: true } }),
    db.askMessage.findMany({ where: { authorId: { in: uIds }, role: "MENTOR", createdAt: { gte: from } }, select: { authorId: true, createdAt: true } }),
    db.auditEvent.findMany({ where: { actorId: { in: uIds }, createdAt: { gte: from } }, select: { actorId: true, createdAt: true } }),
    db.askStateChange.findMany({ where: { actorId: { in: uIds }, createdAt: { gte: from } }, select: { actorId: true, createdAt: true } }),
    db.connection.findMany({ where: { mentorId: { in: mIds }, status: "HELD", scheduledAt: { gte: from } }, select: { mentorId: true, scheduledAt: true } }),
    db.resource.findMany({ where: { contributorId: { in: uIds }, createdAt: { gte: from } }, select: { contributorId: true, createdAt: true } }),
    // The last time ever, for mentors quiet for longer than the window.
    db.shortlistEntry.findMany({ where: { mentorId: { in: mIds }, respondedAt: { not: null } }, orderBy: { respondedAt: "desc" }, distinct: ["mentorId"], select: { mentorId: true, respondedAt: true } }),
    db.askMessage.findMany({ where: { authorId: { in: uIds }, role: "MENTOR" }, orderBy: { createdAt: "desc" }, distinct: ["authorId"], select: { authorId: true, createdAt: true } }),
    db.auditEvent.findMany({ where: { actorId: { in: uIds } }, orderBy: { createdAt: "desc" }, distinct: ["actorId"], select: { actorId: true, createdAt: true } }),
    db.askStateChange.findMany({ where: { actorId: { in: uIds } }, orderBy: { createdAt: "desc" }, distinct: ["actorId"], select: { actorId: true, createdAt: true } }),
    db.connection.findMany({ where: { mentorId: { in: mIds }, status: "HELD", scheduledAt: { not: null } }, orderBy: { scheduledAt: "desc" }, distinct: ["mentorId"], select: { mentorId: true, scheduledAt: true } }),
    db.resource.findMany({ where: { contributorId: { in: uIds } }, orderBy: { createdAt: "desc" }, distinct: ["contributorId"], select: { contributorId: true, createdAt: true } }),
    db.auditEvent.findMany({ where: { action: "mentor.nudged", objectId: { in: uIds } }, orderBy: { createdAt: "desc" }, distinct: ["objectId"], select: { objectId: true, createdAt: true } }),
    db.resource.findMany({ where: { moderation: "APPROVED", createdAt: { gte: p.prevSince } }, select: { id: true, title: true, type: true, createdAt: true } }),
    db.resource.findMany({ where: { lastReviewed: { gte: p.prevSince } }, select: { createdAt: true, lastReviewed: true } }),
    db.event.findMany({ where: { createdAt: { gte: p.prevSince } }, select: { createdAt: true } }),
    db.resource.count({ where: { moderation: "PENDING" } }),
    db.ask.findMany({ where: { submittedAt: { gte: p.prevSince }, deletedAt: null }, select: { submittedAt: true } }),
  ]);

  /* ── People ── */
  const [newProfiles, newProfilesPrev] = split(users, (u) => u.createdAt);
  const roleRow = (r: Role, label: string) => { const rows = users.filter((u) => u.roles.includes(r)); const [n, prev] = split(rows, (u) => u.createdAt); return { label, n, d: delta(n, prev, true, prior) }; };
  let runP = usersBefore, runM = mentorsBefore;
  const growth = months.map((month) => {
    for (const u of users) if (monthIndex([month], u.createdAt) === 0) { runP++; if (u.roles.includes("MENTOR")) runM++; }
    return { month, profiles: runP, mentors: runM };
  });

  /* ── Appointments ── */
  const booked = split(history.filter((h) => h.to === "SCHEDULED"), (h) => h.createdAt);
  const ends = history.map((h) => ({ ...h, outcome: outcomeOf(h) })).filter((h): h is typeof h & { outcome: Outcome } => h.outcome !== null);
  const count = (o: Outcome, cur: boolean) => ends.filter((e) => e.outcome === o && (cur ? inCur(e.createdAt) : inPrev(e.createdAt))).length;
  const outcomes = OUTCOMES.map((key) => ({ key, n: count(key, true), prev: count(key, false) }));
  const nOf = (k: Outcome, prev = false) => outcomes.find((o) => o.key === k)![prev ? "prev" : "n"];
  const noShow = rate(nOf("MISSED"), nOf("MISSED") + nOf("COMPLETED"));
  const noShowPrev = rate(nOf("MISSED", true), nOf("MISSED", true) + nOf("COMPLETED", true));
  const missedEnds = ends.filter((e) => e.outcome === "MISSED" && inCur(e.createdAt)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const conns = missedEnds.length ? await db.connection.findMany({ where: { askId: { in: missedEnds.map((m) => m.askId) } }, select: { askId: true, mentor: { select: { userId: true, user: { select: { name: true } } } }, participant: { select: { user: { select: { name: true } } } } } }) : [];
  const connOf = new Map(conns.map((c) => [c.askId, c]));
  const missed: MissedRow[] = missedEnds.flatMap((m) => { const c = connOf.get(m.askId); return c ? [{ askId: m.askId, at: m.createdAt, participant: shortName(c.participant.user.name), mentor: c.mentor.user.name, mentorUserId: c.mentor.userId, who: missedBy(m.note) }] : []; });

  /* ── Mentors ── */
  const events_: { u: string; at: Date }[] = [
    ...steps.map((s) => ({ u: userOf.get(s.mentorId)!, at: s.respondedAt! })),
    ...msgs.map((m) => ({ u: m.authorId, at: m.createdAt })),
    ...acts.map((a) => ({ u: a.actorId!, at: a.createdAt })),
    ...moves.map((a) => ({ u: a.actorId!, at: a.createdAt })),
    ...held.map((h) => ({ u: userOf.get(h.mentorId)!, at: h.scheduledAt! })),
    ...contributed.map((r) => ({ u: r.contributorId!, at: r.createdAt })),
  ].filter((e) => e.u && e.at <= now);
  const lastEver = new Map<string, Date>();
  const bump = (u: string | null | undefined, d: Date | null | undefined) => { if (u && d && d <= now) lastEver.set(u, latest(lastEver.get(u), d)!); };
  for (const s of lastSteps) bump(userOf.get(s.mentorId), s.respondedAt);
  for (const m of lastMsgs) bump(m.authorId, m.createdAt);
  for (const a of lastActs) bump(a.actorId, a.createdAt);
  for (const a of lastMoves) bump(a.actorId, a.createdAt);
  for (const h of lastHeld) bump(userOf.get(h.mentorId), h.scheduledAt);
  for (const r of lastContrib) bump(r.contributorId, r.createdAt);
  const nudgeOf = new Map(nudges.map((n) => [n.objectId!, n.createdAt]));
  const activeIn = (u: string, a: Date, b: Date) => events_.some((e) => e.u === u && e.at >= a && e.at < b);
  const heldBy = (u: string) => held.filter((h) => userOf.get(h.mentorId) === u && inCur(h.scheduledAt!)).length;
  const answeredBy = (u: string) => steps.filter((s) => userOf.get(s.mentorId) === u && inCur(s.respondedAt!)).length;
  const end = new Date(now.getTime() + 1);
  const mentors: MentorRow[] = mentorProfiles.map((m) => {
    const lastActive = lastEver.get(m.userId) ?? null;
    const activeInPeriod = activeIn(m.userId, p.since, end);
    const lastNudge = nudgeOf.get(m.userId) ?? null;
    return {
      userId: m.userId, name: m.user.name, expertise: expertiseLabel(m.primaryExpertise), joinedAt: m.createdAt, lastActive, daysInactive: daysSince(lastActive ?? m.createdAt, now),
      activeInPeriod, inactive: isInactive(m.createdAt, activeInPeriod, now), held: heldBy(m.userId), responses: answeredBy(m.userId),
      hoursGiven: Math.round(m.hoursGivenThisMonth * 10) / 10, monthlyHours: m.monthlyHours, lastNudge, canNudge: canNudge(lastNudge, now),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const inactive = mentors.filter((m) => m.inactive).length;
  const inactivePrev = mentorProfiles.filter((m) => m.createdAt < p.since && isInactive(m.createdAt, activeIn(m.userId, p.prevSince, p.since), p.since)).length;
  const activeByMonth = months.map((month) => ({ month, n: new Set(events_.filter((e) => e.at >= month.start && e.at < (month.end === now ? end : month.end)).map((e) => e.u)).size }));

  /* ── Content ── */
  const [articles, articlesPrev] = split(resources.filter((r) => r.type === "ARTICLE"), (r) => r.createdAt);
  const [others, othersPrev] = split(resources.filter((r) => r.type !== "ARTICLE"), (r) => r.createdAt);
  const updatedRows = reviewed.filter((r) => r.lastReviewed && r.lastReviewed.getTime() - r.createdAt.getTime() > DAY);
  const [updated, updatedPrev] = split(updatedRows, (r) => r.lastReviewed!);
  const [newEvents, newEventsPrev] = split(events, (e) => e.createdAt);
  const [submitted, submittedPrev] = split(asks, (a) => a.submittedAt!);

  const missedN = nOf("MISSED"), missedPrevN = nOf("MISSED", true);
  return {
    range, rangeLabel: RANGE_LABEL[range], priorLabel: prior, rangeText: rangeText(p), months,
    kpi: {
      newProfiles: { n: newProfiles, d: delta(newProfiles, newProfilesPrev, true, prior) },
      booked: { n: booked[0], d: delta(booked[0], booked[1], true, prior) },
      missed: { n: missedN, d: delta(missedN, missedPrevN, false, prior), noShow, noShowD: ppDelta(noShow, noShowPrev, false, prior) },
      inactive: { n: inactive, d: delta(inactive, inactivePrev, false, prior), of: mentors.length },
      articles: { n: articles, d: delta(articles, articlesPrev, true, prior) },
    },
    outcomes, noShowPrev, activeByMonth, growth, mentors, missed,
    content: [
      { label: "New articles", sub: "Published to the library", n: articles, d: delta(articles, articlesPrev, true, prior) },
      { label: "Other new resources", sub: "Guides, templates and recordings", n: others, d: delta(others, othersPrev, true, prior) },
      { label: "Resources updated", sub: "Reviewed or edited after publishing", n: updated, d: delta(updated, updatedPrev, true, prior) },
      { label: "New events", sub: "Workshops, panels and programs added", n: newEvents, d: delta(newEvents, newEventsPrev, true, prior) },
    ],
    pendingResources: pending,
    recentResources: resources.filter((r) => inCur(r.createdAt)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 6).map((r) => ({ id: r.id, title: r.title, type: r.type, at: r.createdAt })),
    people: [roleRow("PARTICIPANT", "Participants"), roleRow("MENTOR", "Mentors (including applicants)"), roleRow("GUARDIAN", "Parents and guardians")],
    asks: { submitted, d: delta(submitted, submittedPrev, true, prior) },
    takeaways: takeaways({ rangeLabel: RANGE_LABEL[range], priorLabel: prior, newProfiles, newProfilesPrev, booked: booked[0], completed: nOf("COMPLETED"), missed: missedN, noShow, noShowPrev, inactive, approvedMentors: mentors.length, articles, articlesPrev }),
  };
}

/** Counts only, for the CSV export. No names leave the console this way. */
export function insightsCsvRows(i: Insights): (string | number)[][] {
  return [
    ["Overview", "Period", `${i.rangeLabel} (${i.rangeText.replace(" – ", " to ")})`],
    ["Overview", "New profiles", i.kpi.newProfiles.n],
    ["Overview", "Appointments booked", i.kpi.booked.n],
    ["Overview", "Appointments missed", i.kpi.missed.n],
    ["Overview", "No-show rate (%)", i.kpi.missed.noShow ?? ""],
    ["Overview", "Mentors with no activity", i.kpi.inactive.n],
    ["Overview", "Approved mentors", i.kpi.inactive.of],
    ["Overview", "New articles published", i.kpi.articles.n],
    ...i.outcomes.map((o) => ["Appointment outcomes", o.key[0] + o.key.slice(1).toLowerCase(), o.n]),
    ...i.activeByMonth.map((a) => ["Active mentors by month", a.month.key, a.n]),
    ...i.growth.flatMap((g) => [["Total profiles by month", g.month.key, g.profiles], ["Total mentors by month", g.month.key, g.mentors]]),
    ...i.content.map((c) => ["Content and resources", c.label, c.n]),
    ...i.people.map((x) => ["New profiles by role", x.label, x.n]),
    ["People", "Asks submitted", i.asks.submitted],
  ];
}
