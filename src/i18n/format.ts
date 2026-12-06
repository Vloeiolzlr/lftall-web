import type { Locale } from "./config";

// 날짜 · 시각 표기 (L-2a, #135) — 시간대는 지금처럼 보는 사람 컴퓨터 시간대
//   한국어: "12.06(토)" · "오늘 21:00" · "3시간 전"
//   영어:   "Dec 6 (Sat)" · "Today 21:00" · "3h ago"

const KO_DOW = ["일", "월", "화", "수", "목", "금", "토"];
const p2 = (n: number) => String(n).padStart(2, "0");

const toDate = (v: string | Date) => (v instanceof Date ? v : new Date(v));
const hm = (d: Date) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
/** 자정 기준 며칠 차이 (오늘 0 · 내일 1 · 어제 -1) */
const dayDiff = (d: Date, now = new Date()) =>
  Math.round(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000,
  );

/** 날짜 + 요일 — "12.06(토)" · "Dec 6 (Sat)" */
export function formatDay(v: string | Date, locale: Locale): string {
  const d = toDate(v);
  if (Number.isNaN(d.getTime())) return String(v);
  if (locale === "ko") return `${p2(d.getMonth() + 1)}.${p2(d.getDate())}(${KO_DOW[d.getDay()]})`;
  const md = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d);
  const dow = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(d);
  return `${md} (${dow})`;
}

/** 날짜 + 연도 — "2026.12.06" · "Dec 6, 2026" */
export function formatFullDay(v: string | Date, locale: Locale): string {
  const d = toDate(v);
  if (Number.isNaN(d.getTime())) return String(v);
  if (locale === "ko") return `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}`;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(d);
}

/** 일정 — "오늘 21:00" · "내일 21:00" · "10.11(토) 15:00" / "Today 21:00" · "Tomorrow 21:00" · "Oct 11 (Sat) 15:00" */
export function formatWhen(v: string | Date, locale: Locale, now = new Date()): string {
  const d = toDate(v);
  if (Number.isNaN(d.getTime())) return String(v);
  const n = dayDiff(d, now);
  if (n === 0) return `${locale === "ko" ? "오늘" : "Today"} ${hm(d)}`;
  if (n === 1) return `${locale === "ko" ? "내일" : "Tomorrow"} ${hm(d)}`;
  return `${formatDay(d, locale)} ${hm(d)}`;
}

/** 지난 시각 — "방금" · "12분 전" · "3시간 전" · "어제" · "4일 전" · 일주일 넘으면 날짜
 *  / "just now" · "12m ago" · "3h ago" · "yesterday" · "4d ago" */
export function formatAgo(v: string | Date, locale: Locale, now = new Date()): string {
  const d = toDate(v);
  if (Number.isNaN(d.getTime())) return String(v);
  const min = Math.max(0, Math.floor((now.getTime() - d.getTime()) / 60000));
  const ko = locale === "ko";
  if (min < 1) return ko ? "방금" : "just now";
  if (min < 60) return ko ? `${min}분 전` : `${min}m ago`;
  if (min < 60 * 24) return ko ? `${Math.floor(min / 60)}시간 전` : `${Math.floor(min / 60)}h ago`;
  if (min < 60 * 48) return ko ? "어제" : "yesterday";
  if (min < 60 * 24 * 7) return ko ? `${Math.floor(min / 1440)}일 전` : `${Math.floor(min / 1440)}d ago`;
  return ko ? `${p2(d.getMonth() + 1)}.${p2(d.getDate())}` : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d);
}
