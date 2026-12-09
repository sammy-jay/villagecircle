/**
 * EX14 Data export as one spreadsheet a member can open and read without help: plain-English sections and labels,
 * readable dates, Yes and No, and a short "About this file" block at the top. Columns: Section, Item, Detail, Value.
 * Pure: takes what buildExport gathered (already scrubbed of other people's contact details).
 */
import { toCsv } from "./safety-user";

type Row = { Section: string; Item: string; Detail: string; Value: string };

const SECTIONS: Record<string, [title: string, item: string]> = {
  account: ["Your account", ""],
  profile: ["Your profile", ""],
  goals: ["Your goals", "Goal"],
  asks: ["Your Asks", "Ask"],
  conversations: ["Your mentoring conversations", "Conversation"],
  mentorProfile: ["Your mentor profile", ""],
  mentoringConversations: ["Conversations you mentored", "Conversation"],
  attestations: ["Mentor statements you signed", "Statement"],
  guardian: ["You as a guardian", ""],
  authorizations: ["Decisions you made as a guardian", "Decision"],
  savedResources: ["Saved from the Library", "Saved item"],
  thanksWritten: ["Thank-you notes you wrote", "Note"],
  consents: ["Permissions you gave", "Permission"],
  notifications: ["Notifications we sent you", "Notification"],
};

const LABELS: Record<string, string> = {
  name: "Name", emailAddress: "Email address", phoneNumber: "Phone number", dateOfBirth: "Date of birth", roles: "Account type", languages: "Languages",
  countryOfOrigin: "Country of origin", countryOfResidence: "Country you live in", createdAt: "Joined on",
  stage: "Where you are right now", journey: "Your current situation", journeyNote: "Anything else you told us", support: "How we can help",
  interests: "Interests (from an earlier version of sign-up)", goals: "Goal", visibility: "Profile visibility", communityBackground: "Community background",
  statement: "Goal", targetDate: "Target date", progress: "Progress", tasks: "Tasks",
  topic: "Topic", state: "Status", submittedAt: "Sent on", note: "Note from the team",
  date: "Date", mentorFirstName: "Mentor", participantFirstName: "Participant", outcome: "Outcome", nextSteps: "Next steps", recording: "Recording", minutes: "Length in minutes", status: "Status",
  bio: "Bio", primaryExpertise: "Main area", extraExpertise: "Other areas", monthlyHours: "Hours a month", linkedinUrl: "LinkedIn",
  version: "Version", signedAt: "Signed on", relationship: "Relationship", attendancePreference: "Joining calls", authorizedYoungPeopleCount: "Young people linked to you",
  kind: "What it was", approved: "Approved", granted: "Given", at: "Date", title: "Title", body: "Message",
};
/** Fields that hold a calendar date, not a moment: shown without a time. */
const DATE_ONLY = new Set(["dateOfBirth", "targetDate"]);
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

const words = (key: string) => { const s = key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim().toLowerCase(); return s ? s[0]!.toUpperCase() + s.slice(1) : s; };
const label = (key: string) => LABELS[key] ?? (key.includes(" ") ? key : words(key));

export function exportValue(key: string, v: unknown, tz: string): string {
  if (v == null || v === "") return "";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (v instanceof Date || (typeof v === "string" && ISO.test(v))) {
    const d = v instanceof Date ? v : new Date(v);
    if (Number.isNaN(d.getTime())) return String(v);
    return DATE_ONLY.has(key)
      ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(d)
      : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: tz, timeZoneName: "short" }).format(d).replace(/ at /, ", ");
  }
  if (Array.isArray(v)) return v.map((x) => exportValue(key, x, tz)).filter(Boolean).join(", ");
  if (typeof v === "string" && /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/.test(v) && v.length > 2) return words(v.toLowerCase());
  return String(v);
}

/** The whole export as a CSV string (with a byte-order mark so Excel reads accents correctly). */
export function exportCsv(data: Record<string, unknown>, opts: { tz: string; now?: Date }): string {
  const now = opts.now ?? new Date();
  const rows: Row[] = [];
  const add = (Section: string, Item: string, Detail: string, Value: string) => rows.push({ Section, Item, Detail, Value });
  const about = "About this file";
  add(about, "", "What this is", "A copy of the information The Village Circle holds about your account.");
  add(about, "", "How to read it", "Each row is one piece of information. Section is the part of the app it comes from, Item says which one (for example Ask 2), and Detail says what the value is.");
  add(about, "", "Exported on", exportValue("exportedAt", now, opts.tz));
  add(about, "", "Questions", "Go to Help in the app, or reply to any email from us.");

  const fields = (section: string, item: string, obj: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) fields(section, item, v as Record<string, unknown>); // already labelled groups, such as Ask answers
      else { const value = exportValue(k, v, opts.tz); if (value) add(section, item, label(k), value); }
    }
  };
  for (const [key, value] of Object.entries(data)) {
    if (key === "exportedAt") continue;
    const [title, itemName] = SECTIONS[key] ?? [words(key), "Item"];
    if (Array.isArray(value)) {
      if (!value.length) { add(title, "", "", "None"); continue; }
      value.forEach((x, i) => {
        const o = (x ?? {}) as Record<string, unknown>;
        const named = ["topic", "title", "statement", "kind"].map((k) => o[k]).find((s) => typeof s === "string" && s);
        fields(title, `${itemName} ${i + 1}${named ? `: ${exportValue("", named, opts.tz)}` : ""}`, o);
      });
    } else if (value && typeof value === "object") fields(title, "", value as Record<string, unknown>);
    else if (value != null) add(title, "", "", exportValue(key, value, opts.tz));
  }
  return `﻿${toCsv(rows)}`;
}
