"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/dc/icons";
import { bellAction, bellReadAction, bellReadAllAction, type BellItem } from "@/app/notify-actions";
import { cn } from "@/lib/cn";
import { CATEGORY_LABEL, CATEGORY_LOOK, WHEN_GROUPS, countByCategory, visibleCategories, type NoticeCategory } from "@/lib/domain/notification-kind";
import { LIVE_EVENT } from "./live-updates";

const SNOOZE_KEY = "vc-urgent-snooze";
const SEEN_KEY = "vc-bell-seen";
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked: the pop-up just shows again */ } };

/**
 * NT3 Notifications: the panel from the bell (desktop top bar), a pop-up for urgent unread items with "Remind me in 15 min",
 * and toasts that leave after 6 seconds when something new arrives while the page is open. Checks again every minute.
 */
export function NotificationBell({ initialUnread }: { initialUnread?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ items: BellItem[]; unread: number } | null>(null);
  const [toasts, setToasts] = useState<BellItem[]>([]);
  const [urgent, setUrgent] = useState<BellItem | null>(null);
  const [tab, setTab] = useState<NoticeCategory | "all">("all");
  const wrap = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const d = await bellAction(); setData(d);
    const seen = Number(read(SEEN_KEY) ?? 0);
    const fresh = d.items.filter((i) => i.unread && +new Date(i.at) > seen);
    if (seen && fresh.length) { setToasts((t) => [...fresh.filter((f) => !f.urgent), ...t].slice(0, 3)); }
    if (d.items.length) write(SEEN_KEY, String(Math.max(seen, ...d.items.map((i) => +new Date(i.at)))));
    const snoozed = Number(read(SNOOZE_KEY) ?? 0) > Date.now();
    setUrgent(snoozed ? null : d.items.find((i) => i.urgent && i.unread) ?? null);
  }, []);

  // Reload when the page's live check sees a change (seconds), and every minute as a fallback.
  useEffect(() => {
    void load(); const t = setInterval(() => void load(), 60_000);
    const onLive = () => void load(); window.addEventListener(LIVE_EVENT, onLive);
    return () => { clearInterval(t); window.removeEventListener(LIVE_EVENT, onLive); };
  }, [load]);
  useEffect(() => { if (!toasts.length) return; const t = setTimeout(() => setToasts((x) => x.slice(0, -1)), 6000); return () => clearTimeout(t); }, [toasts]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const go = async (i: BellItem) => { setOpen(false); setUrgent(null); await bellReadAction(i.id); router.push(i.link ?? "/notifications"); router.refresh(); };
  const unread = data ? data.unread > 0 : !!initialUnread;

  return (
    <div ref={wrap} className="relative">
      <button type="button" onClick={() => { setOpen((o) => !o); if (!open) void load(); }} aria-expanded={open} aria-haspopup="dialog" aria-label={unread ? `Notifications, ${data?.unread ?? "new"} unread` : "Notifications"} className="relative flex size-11 items-center justify-center rounded-full bg-sand">
        <Icon name="bell" size={21} />
        {unread && <span className="absolute right-[9px] top-2 size-2.5 rounded-full border-2 border-sand bg-clay" />}
      </button>
      {open && <Panel data={data} tab={tab} setTab={setTab} go={go} close={() => setOpen(false)} readAll={async () => { await bellReadAllAction(); await load(); router.refresh(); }} />}
      {urgent && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(20,16,10,.45)] lg:items-center">
          <div role="alertdialog" aria-modal="true" aria-labelledby="urgent-t" className="w-full rounded-t-[28px] bg-card p-6 lg:w-[460px] lg:rounded-[28px]">
            <span className="flex size-12 items-center justify-center rounded-[16px] bg-blush text-blush-ink"><Icon name="alert" size={24} /></span>
            <h2 id="urgent-t" className="mt-3 font-display text-[23px] font-extrabold leading-tight">{urgent.title}</h2>
            <p className="mt-1.5 text-[15px] leading-normal text-bark">{urgent.body}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" autoFocus onClick={() => void go(urgent)} className="dc-btn dc-btn-primary h-[52px]">Open it now</button>
              <button type="button" onClick={() => { write(SNOOZE_KEY, String(Date.now() + 15 * 60_000)); setUrgent(null); }} className="dc-btn dc-btn-ghost h-[48px]">Remind me in 15 min</button>
            </div>
          </div>
        </div>
      )}
      {toasts.length > 0 && (
        <div className="fixed bottom-6 right-6 z-[60] flex w-[340px] flex-col gap-2" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="flex items-start gap-3 rounded-[20px] bg-ink p-4 text-paper shadow-lg">
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[10px]", CATEGORY_LOOK[t.category].tile)}><Icon name={t.icon} size={17} /></span>
              <span className="min-w-0 flex-1"><b className="block text-[14.5px]">{t.title}</b><span className="line-clamp-2 block text-[13px] opacity-80">{t.body}</span></span>
              <button type="button" onClick={() => void go(t)} className="text-[13px] font-bold text-butter">View</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The dropdown: category tabs with unread counts, rows grouped Today / This week / Earlier, each with its coloured tile and tag. */
function Panel({ data, tab, setTab, go, close, readAll }: {
  data: { items: BellItem[]; unread: number } | null; tab: NoticeCategory | "all"; setTab: (t: NoticeCategory | "all") => void;
  go: (i: BellItem) => Promise<void>; close: () => void; readAll: () => Promise<void>;
}) {
  const items = data?.items ?? [];
  const unreadIn = countByCategory(items.filter((i) => i.unread).map((i) => i.category));
  const tabs = visibleCategories(countByCategory(items.map((i) => i.category)));
  const shown = items.filter((i) => tab === "all" || i.category === tab);
  const chip = (key: NoticeCategory | "all", label: string, n: number) => {
    const on = tab === key;
    return (
      <button key={key} type="button" onClick={() => setTab(key)} aria-pressed={on} className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-[6px] text-[13px] font-semibold", on ? "bg-forest text-forest-ink" : "bg-sand text-bark hover:bg-line")}>
        {label}{n > 0 && <span className={cn("min-w-[18px] rounded-full px-1.5 text-center text-[11.5px] font-bold leading-[18px]", on ? "bg-card/25" : "bg-card text-ink")}>{n}</span>}
      </button>
    );
  };
  return (
    <div role="dialog" aria-label="Notifications" className="absolute right-0 top-[54px] z-40 flex max-h-[min(680px,calc(100vh-90px))] w-[420px] max-w-[calc(100vw-24px)] flex-col rounded-[24px] border border-line bg-card shadow-[0_18px_40px_rgba(29,25,20,.16)]">
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <h2 className="font-display text-[20px] font-extrabold">Notifications</h2>
        {(data?.unread ?? 0) > 0 && <button type="button" onClick={() => void readAll()} className="inline-flex items-center gap-1 text-[13px] font-bold text-clay"><Icon name="check" size={15} />Mark all as read</button>}
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 pb-3" role="group" aria-label="Show">
        {chip("all", "All", data?.unread ?? 0)}
        {tabs.map((k) => chip(k, CATEGORY_LABEL[k], unreadIn[k]))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto border-t border-line px-2.5 pb-2">
        {!data ? <p className="px-3 py-5 text-[14px] text-bark">Loading…</p>
          : !shown.length ? <p className="px-3 py-6 text-center text-[14px] text-bark">{tab === "all" ? "Nothing here yet." : `Nothing in ${CATEGORY_LABEL[tab]} right now.`}</p>
          : WHEN_GROUPS.map((g) => {
            const list = shown.filter((i) => i.group === g); if (!list.length) return null;
            return (
              <section key={g} aria-label={g}>
                <h3 className="px-2.5 pb-1 pt-3 text-[11.5px] font-extrabold uppercase tracking-[.07em] text-stone">{g}</h3>
                <ul className="flex flex-col gap-0.5">{list.map((i) => <li key={i.id}><Row i={i} go={go} /></li>)}</ul>
              </section>
            );
          })}
      </div>
      <Link href="/notifications" onClick={close} className="flex items-center justify-center gap-1.5 rounded-b-[24px] border-t border-line px-3 py-3.5 text-[14px] font-bold text-clay hover:bg-sand/60">See all notifications<Icon name="arrowRight" size={16} /></Link>
    </div>
  );
}

function Row({ i, go }: { i: BellItem; go: (i: BellItem) => Promise<void> }) {
  const look = CATEGORY_LOOK[i.category];
  return (
    <button type="button" onClick={() => void go(i)} className={cn("flex w-full items-start gap-3 rounded-[16px] px-2.5 py-2.5 text-left hover:bg-sand/70", i.unread && "bg-paper")}>
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[13px]", look.tile)}><Icon name={i.icon} size={20} /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <b className={cn("min-w-0 flex-1 text-[14.5px] leading-snug", i.unread ? "font-extrabold" : "font-semibold")}>{i.title}</b>
          <span className="shrink-0 pt-[1px] text-[12px] text-stone">{i.time}</span>
        </span>
        <span className="mt-0.5 line-clamp-2 block text-[13px] leading-[1.4] text-bark">{i.body}</span>
        <span className="mt-1.5 flex items-center gap-2">
          <span className={cn("rounded-full px-2 py-[2px] text-[11.5px] font-bold", look.tag)}>{CATEGORY_LABEL[i.category]}</span>
          {i.unread && <span className="size-2 rounded-full bg-clay" aria-label="Unread" />}
        </span>
      </span>
      <Icon name="chevronRight" size={18} className="mt-2.5 shrink-0 text-stone" />
    </button>
  );
}
