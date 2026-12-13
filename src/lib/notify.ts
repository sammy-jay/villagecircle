import { randomUUID } from "node:crypto";
import { db } from "./db";
import { sendEmail } from "./integrations/email";
import { esc } from "./account";
import { richHtml } from "./domain/rich-text";

const APP = () => process.env.APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000";
export const appUrl = (path: string) => `${APP()}${path}`;

/** Optional messages a person can mute (NT-1 "What you can mute"). Everything else is always on. */
const MUTABLE: Record<string, string> = { "resource.new": "resources", "event.new": "events", "review.monthly": "review" };

/** In-app notification, plus an email. Bodies must never carry the other party's contact details or full names (BR-10). */
export async function notify(userId: string, event: string, title: string, body: string, o: { email?: boolean; link?: string; dedupeKey?: string; attachments?: { filename: string; content: string }[] } = {}) {
  // The dedupe index is unique, and MongoDB counts a missing key as a value: without a key of its own, only the first
  // notification could ever be stored and every later one failed silently. So every notification gets a key; a caller's
  // key still dedupes repeats (reminders, sweeps), and the generated one never collides.
  const dedupeKey = o.dedupeKey ?? `n:${randomUUID()}`;
  try {
    await db.notification.create({ data: { userId, event, channel: "IN_APP", title, body, link: o.link?.startsWith("/") && !o.link.startsWith("//") ? o.link : null, sentAt: new Date(), readAt: null, dedupeKey } });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return; // duplicate dedupeKey: already sent
    console.error("notify", event, e); return;
  }
  if (o.email === false) return;
  const mutable = MUTABLE[event];
  if (mutable) { const pref = await db.setting.findUnique({ where: { key: `notify-prefs:${userId}` } }); if ((pref?.value as Record<string, string> | null)?.[mutable] === "OFF") return; }
  const u = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!u) return;
  const btn = o.link ? `<p><a href="${appUrl(o.link)}" style="background:#1F4D36;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;display:inline-block">Open The Village Circle</a></p>` : "";
  await sendEmail({ to: u.email, subject: title, html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1D1914"><h2 style="font-family:Georgia,serif">${esc(title)}</h2>${richHtml(body)}${btn}</div>`, attachments: o.attachments }).catch(() => undefined);
}

/** Everyone who can act on safeguarding. */
export async function safeguardingLeads() { return db.user.findMany({ where: { roles: { has: "SAFEGUARDING_LEAD" } }, select: { id: true } }); }
export async function notifySafeguarding(event: string, title: string, body: string, link = "/admin") {
  for (const u of await safeguardingLeads()) await notify(u.id, event, title, body, { link });
}
