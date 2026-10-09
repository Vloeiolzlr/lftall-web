"use client";

// 건수 배지 — 헤더 신청함 · 관리자 사이드바가 같은 값을 봅니다.
// 화면에서 처리하면 그 화면이 setCount 로 새 값을 알리고, 배지는 바로 바뀝니다.
// 실서비스: 처음 값은 GET /api/inbox/count · GET /api/admin/counts 로 받고,
//          이후에는 처리 응답이나 30초 간격 다시 불러오기로 맞춥니다 (refreshCounts).

import { useSyncExternalStore } from "react";
import { mockInbox } from "./inbox";

export type CountKey = "inbox" | "admin:verify" | "admin:clans" | "admin:disputes" | "admin:reports";

const INITIAL: Record<CountKey, number> = {
  inbox: mockInbox.filter((x) => x.box === "received" && x.status === "PENDING").length,
  "admin:verify": 4,
  "admin:clans": 3,
  "admin:disputes": 2,
  "admin:reports": 7,
};

let counts = { ...INITIAL };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function setCount(key: CountKey, n: number) {
  if (counts[key] === n) return;
  counts = { ...counts, [key]: Math.max(0, n) };
  emit();
}

/** 서버에서 받은 건수로 한꺼번에 덮어씁니다 */
export function setCounts(next: Partial<Record<CountKey, number>>) {
  counts = { ...counts, ...next };
  emit();
}

export function useCount(key: CountKey) {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => counts[key],
    () => INITIAL[key]
  );
}
