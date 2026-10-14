"use client";

// 알림 목록을 헤더 종 · /notifications 가 함께 씁니다 — 한쪽에서 읽으면 다른 쪽도 바로 바뀌어요.
// 처음 한 번 불러오고(getNotifications), 읽음 처리는 화면을 먼저 바꾼 뒤 서버에 보냅니다.
// 새 알림은 새로고침 없이: 창이 보이는 동안 30초마다, 그리고 창으로 돌아올 때 다시 불러옵니다.

import { useEffect, useSyncExternalStore } from "react";
import { USE_MOCK, getNotifications, markAllNotificationsRead, markNotificationRead } from "./api";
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

const POLL_MS = 30_000;

function load(force = false) {
  if (loading || (loaded && !force)) return loading;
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

// 종 · 알림 화면이 여러 개 떠 있어도 타이머는 하나만
let watchers = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const refresh = () => {
  if (document.visibilityState === "visible") void load(true);
};
function watch() {
  // 목업은 매번 새 목록이라 읽음 표시가 풀리므로 다시 불러오지 않음
  if (USE_MOCK || watchers++ > 0) return;
  timer = setInterval(refresh, POLL_MS);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("focus", refresh);
}
function unwatch() {
  if (USE_MOCK || --watchers > 0) return;
  clearInterval(timer);
  document.removeEventListener("visibilitychange", refresh);
  window.removeEventListener("focus", refresh);
}
export function useNotifications(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    void load();
    watch();
    return unwatch;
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
