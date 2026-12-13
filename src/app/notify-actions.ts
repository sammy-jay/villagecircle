"use server";

import { getSession } from "@/lib/auth";
import { listNotifications, markAllRead, markRead, unreadCount } from "@/lib/notifications";
import { noticeCategory, noticeIcon, noticeLink, noticeTime, whenGroup, type NoticeCategory, type WhenGroup } from "@/lib/domain/notification-kind";
import type { IconName } from "@/components/dc/icons";
import { APP_TZ } from "@/lib/domain/scheduling";
import { plainText } from "@/lib/domain/rich-text";

/** Events that open the urgent pop-up (NT3): safety first, then anything about to breach a window. */
const URGENT = /^(incident\.|ask\.window_at_risk|mentor\.disclosure|mentor\.suspended|account\.suspended)/;

export type BellItem = {
  id: string; title: string; body: string; when: string; unread: boolean; link: string | null; urgent: boolean; at: string;
  category: NoticeCategory; icon: IconName; group: WhenGroup; time: string;
};

/** NT3 panel from the bell: the newest 30 with their category and day group, and how many are unread. Any signed-in role. */
export async function bellAction(): Promise<{ items: BellItem[]; unread: number }> {
  const id = (await getSession())?.user?.id; if (!id) return { items: [], unread: 0 };
  const [rows, unread] = await Promise.all([listNotifications(id, 30), unreadCount(id)]);
  const now = new Date(); const tz = APP_TZ();
  return {
    unread,
    items: rows.map((n) => ({
      id: n.id, title: n.title, body: plainText(n.body), when: n.when, unread: n.unread, link: noticeLink(n.event, n.link), urgent: URGENT.test(n.event), at: n.createdAt.toISOString(),
      category: noticeCategory(n.event), icon: noticeIcon(n.event), group: whenGroup(n.createdAt, now, tz), time: noticeTime(n.createdAt, now, tz),
    })),
  };
}
export async function bellReadAction(notificationId: string) {
  const id = (await getSession())?.user?.id; if (!id) return;
  await markRead(id, notificationId);
}
export async function bellReadAllAction() {
  const id = (await getSession())?.user?.id; if (!id) return;
  await markAllRead(id);
}
