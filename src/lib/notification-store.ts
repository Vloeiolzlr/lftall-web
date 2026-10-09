"use client";

// 알림 목록을 헤더 종 · /notifications 가 함께 씁니다 — 한쪽에서 읽으면 다른 쪽도 바로 바뀌어요.
// 처음 한 번 불러오고(getNotifications), 읽음 처리는 화면을 먼저 바꾼 뒤 서버에 보냅니다.

import { useEffect, useSyncExternalStore } from "react";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "./api";
import { readSession } from "./session";
import { AppNotification } from "./notifications";

let items: AppNotification[] = [];
let loaded = false;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const set = (next: AppNotification[]) => {
  items = next;
  emit();
};

function load() {
  if (loaded || loading) return loading;
  loading = getNotifications(readSession()?.accessToken ?? null)
    .then((list) => {
      loaded = true;
      set(list);
    })
    .catch(() => {})
    .finally(() => {
      loading = null;
    });
  return loading;
}

export function markRead(id: string) {
  if (!items.some((n) => n.id === id && n.unread)) return;
  set(items.map((n) => (n.id === id ? { ...n, unread: false } : n)));
  void markNotificationRead(readSession()?.accessToken ?? null, id).catch(() => {});
}

export function markAllRead() {
  if (!items.some((n) => n.unread)) return;
  set(items.map((n) => ({ ...n, unread: false })));
  void markAllNotificationsRead(readSession()?.accessToken ?? null).catch(() => {});
}

const EMPTY: AppNotification[] = [];
export function useNotifications(enabled = true) {
  useEffect(() => {
    if (enabled) void load();
  }, [enabled]);
  const list = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => (enabled ? items : EMPTY),
    () => EMPTY
  );
  return { items: list, unread: list.filter((n) => n.unread).length };
}
