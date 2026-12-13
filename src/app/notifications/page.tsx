import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/dc/icons";
import { RoleShell } from "@/components/app/app-shell";
import { AdminShell } from "@/components/app/admin-shell";
import { Card } from "@/components/app/feed";
import { settingsPage } from "@/lib/settings-ctx";
import { adminPage } from "@/lib/admin-ctx";
import { getSession } from "@/lib/auth";
import { listNotifications } from "@/lib/notifications";
import { APP_TZ } from "@/lib/domain/scheduling";
import { db } from "@/lib/db";
import { markAllReadAction, openNotificationAction } from "@/app/participant-actions";
import { cn } from "@/lib/cn";
import { RichText } from "@/components/app/rich-text";
import { plainText } from "@/lib/domain/rich-text";
import { ALL_CATEGORIES, CATEGORY_LABEL, CATEGORY_LOOK, countByCategory, groupByWhen, noticeCategory, noticeIcon, noticeLink, noticeTime, visibleCategories, type NoticeCategory } from "@/lib/domain/notification-kind";

export const metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

/** Where a participant's notification opens when it was sent without a link. */
const FALLBACK: [RegExp, string][] = [
  [/^(ask\.|followup\.|connection\.|conversation\.|recording\.)/, "/asks"], [/^event\./, "/village/events"], [/^resource\./, "/village/library"],
  [/^thanks\./, "/village/community"], [/^(checkin\.due|review\.monthly)/, "/goals"],
];
const fallback = (event: string) => FALLBACK.find(([re]) => re.test(event))?.[1] ?? "/home";

/**
 * NT1 Notifications, for every role: tabs by category (Scheduling, Messages, Tasks, Recognition, and Updates/Safety when
 * there are any) with unread counts, grouped Today / This week / Earlier, and each one opens where it was sent from.
 * Team members see it inside the console.
 */
export default async function Notifications({ searchParams }: { searchParams: { f?: string } }) {
  const s = await getSession();
  const team = !!s?.user?.roles.some((x) => x === "ADMIN" || x === "SAFEGUARDING_LEAD");
  const member = !!s?.user?.roles.some((x) => x === "PARTICIPANT" || x === "MENTOR" || x === "GUARDIAN");
  const t = team && !member ? await adminPage("/notifications", "overview") : null;
  if (t && "to" in t) redirect(t.to);
  const r = t ? null : await settingsPage();
  if (r && "to" in r) redirect(r.to === "/login" ? "/login?next=/notifications" : r.to);
  const userId = t && "ctx" in t ? t.ctx.userId : r && "ctx" in r ? r.ctx.userId : "";
  const role = t ? "TEAM" : r && "ctx" in r ? r.ctx.role : "PARTICIPANT";
  const home = role === "TEAM" ? "/admin" : role === "MENTOR" ? "/mentor" : role === "GUARDIAN" ? "/guardian" : "/home";
  const all = (await listNotifications(userId, 60)).map((n) => ({ ...n, category: noticeCategory(n.event), at: n.createdAt }));
  const now = new Date(); const tz = APP_TZ();
  const tabs = visibleCategories(countByCategory(all.map((n) => n.category)));
  const f: NoticeCategory | "all" = ALL_CATEGORIES.find((k) => k === searchParams.f) ?? "all";
  const rows = all.filter((n) => f === "all" || n.category === f);
  const unreadIn = countByCategory(all.filter((n) => n.unread).map((n) => n.category));
  const unreadAll = all.filter((n) => n.unread).length;
  const groups = groupByWhen(rows, now, tz);

  const guardian = r && "ctx" in r && r.ctx.role === "PARTICIPANT" && r.ctx.minor ? await db.guardianLink.findFirst({ where: { active: true, participant: { userId } }, include: { guardian: { include: { user: true } } } }) : null;
  const aside = (
    <>
      <Card className="p-5">
        <h2 className="font-display text-[19px] font-extrabold leading-[1.12] tracking-[-.01em]">What we send</h2>
        <p className="mt-2 text-[14.5px] leading-normal text-bark">{role === "PARTICIPANT" ? "Only what you need: updates on your Ask, calls and a weekly tip. Never a message from a stranger." : role === "TEAM" ? "Queue alerts, incidents and anything waiting for a person on the team." : "Only what you need: updates on conversations and anything waiting for you."}</p>
        {role !== "TEAM" && <Link href="/settings/notifications" className="mt-3 inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-line px-[13px] py-[7px] text-[13.5px] font-semibold"><Icon name="settings" size={16} />Change settings</Link>}
      </Card>
      {guardian && <div className="flex gap-3 rounded-[22px] bg-mint px-[18px] py-[15px] text-[13.5px] leading-[1.45] text-mint-ink"><Icon name="shieldCheck" size={22} className="shrink-0" /><p><b>Under 18?</b> {guardian.guardian.user.name.split(" ")[0]} also gets a note when a call is booked or changed.</p></div>}
    </>
  );

  const tab = (k: NoticeCategory | "all", label: string, n: number) => {
    const on = k === f;
    return (
      <Link key={k} href={k === "all" ? "/notifications" : `/notifications?f=${k}`} aria-current={on ? "page" : undefined} className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-[14px] py-[8px] text-[13.5px] font-semibold", on ? "bg-forest text-forest-ink" : "bg-sand text-bark")}>
        {label}{n > 0 && <span className={cn("min-w-[20px] rounded-full px-1.5 text-center text-[12px] font-bold leading-[20px]", on ? "bg-card/25" : "bg-card text-ink")}>{n}</span>}
      </Link>
    );
  };

  const body = (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-lg:hidden">
          <h1 className="font-display text-[40px] font-extrabold leading-[1.12] tracking-[-.01em]">Notifications</h1>
          <p className="mt-1 text-[15px] text-bark">Calls, messages and anything waiting for you, newest first.</p>
        </div>
        {unreadAll > 0 && <form action={markAllReadAction} className="max-lg:ml-auto"><button type="submit" className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-line bg-card px-[13px] py-[7px] text-[13.5px] font-semibold"><Icon name="check" size={16} />Mark all as read</button></form>}
      </div>
      <nav aria-label="Show" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
        {tab("all", "All", unreadAll)}
        {tabs.map((k) => tab(k, CATEGORY_LABEL[k], unreadIn[k]))}
      </nav>
      {groups.map(([label, list]) => (
        <section key={label} aria-label={label} className="flex flex-col gap-2.5">
          <h2 className="mt-1.5 text-[12.5px] font-extrabold uppercase tracking-[.06em] text-stone">{label}</h2>
          <div className="overflow-hidden rounded-[22px] border border-line bg-card">
            {list.map((n, idx) => {
              const look = CATEGORY_LOOK[n.category];
              const to = noticeLink(n.event, n.link) ?? (role === "PARTICIPANT" ? fallback(n.event) : home);
              const rich = n.event === "broadcast.announcement"; // announcements are written with formatting and read here in full
              return (
                <form key={n.id} action={openNotificationAction} className={cn(idx > 0 && "border-t border-line")}>
                  <input type="hidden" name="id" value={n.id} /><input type="hidden" name="to" value={to} />
                  <button type="submit" className={cn("flex w-full items-start gap-3 p-3.5 text-left hover:bg-sand/50 lg:gap-4 lg:px-5 lg:py-4", n.unread && "bg-paper")}>
                    <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-[14px] lg:size-12", look.tile)}><Icon name={noticeIcon(n.event)} size={22} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-3">
                        <span className={cn("min-w-0 flex-1 text-[15.5px] leading-[1.25] lg:text-[16px]", n.unread ? "font-extrabold" : "font-semibold")}>{n.title}</span>
                        <span className="shrink-0 pt-0.5 text-[12.5px] text-stone">{noticeTime(n.createdAt, now, tz)}</span>
                      </span>
                      {!rich && <span className="mt-1 block text-[14px] leading-[1.45] text-bark">{plainText(n.body)}</span>}
                      <span className="mt-2 flex items-center gap-2">
                        <span className={cn("rounded-full px-2.5 py-[3px] text-[12px] font-bold", look.tag)}>{CATEGORY_LABEL[n.category]}</span>
                        {n.unread && <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-clay"><span className="size-2 rounded-full bg-clay" />New</span>}
                      </span>
                    </span>
                    <Icon name="chevronRight" size={20} className="mt-3 shrink-0 text-stone" />
                  </button>
                  {rich && <div className="px-3.5 pb-4 pl-[70px] text-bark lg:pl-[84px] lg:pr-5"><RichText body={n.body} size="sm" inherit /></div>}
                </form>
              );
            })}
          </div>
        </section>
      ))}
      {rows.length ? <p className="py-1.5 text-center text-[13.5px] text-stone">You are all caught up. We keep 30 days of notifications.</p>
        : <Card className="flex flex-col items-center gap-2 p-6 text-center"><Icon name="bell" size={28} className="text-stone" /><p className="text-[15px] text-bark">{f === "all" ? "Nothing here yet. Updates on your Asks, calls and events will show up here." : `Nothing in ${CATEGORY_LABEL[f]} right now.`}</p></Card>}
      {role !== "TEAM" && (
        <div className="rounded-card border border-line bg-card p-3.5 lg:hidden">
          <div className="flex items-center gap-3"><Icon name="bell" size={22} className="text-stone" /><p className="flex-1 text-[13.5px] leading-[1.4]">Choose what we send you and how.</p><Link href="/settings/notifications" className="text-[13.5px] font-bold text-clay">Change</Link></div>
        </div>
      )}
    </>
  );
  if (t && "ctx" in t) return <AdminShell ctx={t.ctx} aside={aside} phone={{ back: "/admin", title: "Notifications" }}>{body}</AdminShell>;
  return <RoleShell c={(r as { ctx: Parameters<typeof RoleShell>[0]["c"] }).ctx} aside={aside} phone={{ back: role === "PARTICIPANT" ? "/home" : home, title: "Notifications" }} tabs={role !== "MENTOR"}>{body}</RoleShell>;
}
