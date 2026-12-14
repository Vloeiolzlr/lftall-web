// 프로필 날짜 고르기 (lftall-web #177) — 손으로 치던 연도 · 기간 칸을 드롭다운으로 바꿉니다.
// 서버에는 예전과 같은 글자로 보냅니다: 연도 "2025", 기간 "2025.03 – 2026.01" · "2025.03 – 현재".

/** 연 · 월 한 칸. m 은 "" 이면 월 없이 연도만 */
export interface YearMonth {
  y: string;
  m: string;
}

export interface ParsedPeriod {
  start: YearMonth | null;
  /** "now" = 현 소속 */
  end: YearMonth | "now" | null;
  /** 읽을 수 없는 예전 글자면 false — 화면은 그대로 두고 다시 골라 달라고 안내합니다 */
  ok: boolean;
}

/** 기간 끝이 지금이라는 뜻 — 저장 글자는 언어와 상관없이 "현재" (영어 화면은 labels.ts 가 Present 로 바꿔 보여 줌) */
export const PERIOD_NOW = "현재";
const PERIOD_SEP = " – ";

export function thisYear(): number {
  return new Date().getFullYear();
}

/** from ~ to 연도 글자 목록, 최근 연도가 위로 */
export function yearList(from: number, to: number): string[] {
  const out: string[] = [];
  for (let y = to; y >= from; y--) out.push(String(y));
  return out;
}

export const MONTHS = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];

// "2024.5" · "2024-05" · "2024/5" · "2024년 5월" · "2024" 를 연 · 월로 읽습니다
const YM_RE = /(\d{4})(?:\s*(?:[.\-/]|년)\s*(\d{1,2})(?!\d))?/g;
const NOW_RE = /현재|지금|진행\s*중|present|now|current/i;

function toYm(y: string, m: string | undefined): YearMonth | null {
  const yn = Number(y);
  if (yn < 1950 || yn > 2100) return null;
  if (m === undefined) return { y, m: "" };
  const mn = Number(m);
  if (mn < 1 || mn > 12) return null;
  return { y, m: String(mn).padStart(2, "0") };
}

export function parsePeriod(text: string | undefined | null): ParsedPeriod {
  const s = (text ?? "").trim();
  if (!s) return { start: null, end: null, ok: true };
  const yms: YearMonth[] = [];
  for (const mt of s.matchAll(YM_RE)) {
    const ym = toYm(mt[1], mt[2]);
    if (!ym) return { start: null, end: null, ok: false };
    yms.push(ym);
  }
  // 날짜 말고 남은 글자가 구분자 · "현재" 말고 더 있으면 (예: "작년 여름부터") 못 읽은 걸로 봅니다
  const rest = s.replace(YM_RE, "").replace(NOW_RE, "").replace(/[\s~–—\-.,/()월부터까지]/g, "");
  if (rest) return { start: null, end: null, ok: false };
  const now = NOW_RE.test(s);
  if (yms.length === 2 && !now) return { start: yms[0], end: yms[1], ok: true };
  if (yms.length === 1 && now) return { start: yms[0], end: "now", ok: true };
  // "2024" 처럼 하나만 쓴 건 그 해 안에서 끝난 걸로
  if (yms.length === 1) return { start: yms[0], end: yms[0], ok: true };
  return { start: null, end: null, ok: false };
}

function ymText(v: YearMonth): string {
  return v.m ? `${v.y}.${v.m}` : v.y;
}

/** 시작 · 끝이 다 골라졌을 때만 글자를 만들고, 덜 골랐으면 "" */
export function formatPeriod(start: YearMonth | null, end: YearMonth | "now" | null): string {
  if (!start?.y || !end || (end !== "now" && !end.y)) return "";
  return `${ymText(start)}${PERIOD_SEP}${end === "now" ? PERIOD_NOW : ymText(end)}`;
}

/** 끝이 시작보다 앞이면 true (월이 비었으면 연도로만 비교) */
export function periodReversed(start: YearMonth | null, end: YearMonth | "now" | null): boolean {
  if (!start?.y || !end || end === "now" || !end.y) return false;
  if (start.y !== end.y) return Number(end.y) < Number(start.y);
  return !!start.m && !!end.m && Number(end.m) < Number(start.m);
}
