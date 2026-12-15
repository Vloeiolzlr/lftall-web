// 관리자 「방문 흐름」 — 데이터 형태 · 목업 (lftall-web #161, 서버 lftall-api #173 · #189 세션 시간 · 재방문)
// 실서비스: GET /api/admin/visits/flow?from=&to=&loggedIn=&locale= (모든 관리자, 날짜는 한국 날짜, 없으면 최근 7일)

export interface VisitPageRow {
  /** 정리된 경로 — /players/:id, /en 은 빠지고 언어로 거름 */
  path: string;
  /** 화면을 연 수 */
  views: number;
  /** 이 화면으로 들어온 방문 수 */
  entries: number;
  /** 이 화면에서 나간 방문 수 */
  exits: number;
  /** 이 화면 하나만 보고 나간 방문 수 */
  bounces: number;
}

export interface VisitRefRow {
  /** google.com 등. null = 바로 들어옴 (주소 입력 · 즐겨찾기 · 앱 안 링크) */
  host: string | null;
  visits: number;
}

/** 세션 시간 · 사람 수 (lftall-api #189, rawFrom ~ to, 거르기 적용). 비율은 화면에서 계산 */
export interface VisitEngagement {
  /** 방문 수 (익명 ID 없는 방문 포함) */
  visits: number;
  /** 화면 열기 수 */
  views: number;
  /** 방문 시간 합 (초). 방문 시간 = 첫 기록 ~ 마지막 기록 (탭을 숨기거나 닫은 때 포함) */
  durationSec: number;
  /** 순 방문자 (익명 ID 있는 사람, 추적 거부 브라우저 제외) */
  visitors: number;
  /** 그중 기간 안 첫 방문일 전에 (최근 90일) 온 적 있는 사람 */
  returning: number;
  /** ID 있는 방문의 화면 열기 수 */
  visitorViews: number;
  /** ID 있는 방문의 시간 합 (초) */
  visitorDurationSec: number;
}

/** 한 달 숫자 (거르기 없음). month = 그 달 1일 YYYY-MM-DD, 이번 달은 실시간 */
export interface VisitMonthRow {
  month: string;
  visitors: number;
  returning: number;
  visits: number;
  views: number;
  durationSec: number;
}

export interface VisitFlow {
  /** YYYY-MM-DD (한국 날짜) */
  from: string;
  to: string;
  /** 들어온 곳 · 퍼널이 다루는 첫 날짜 (최근 90일만 원본이 있어서 from 보다 늦을 수 있음) */
  rawFrom: string;
  visits: number;
  views: number;
  bounces: number;
  /** 화면 TOP 50 (views 많은 순) */
  pages: VisitPageRow[];
  /** 들어온 곳 TOP 20 */
  referrers: VisitRefRow[];
  /** 전체 방문 → 가입 화면까지 온 방문 → 가입 완료 */
  signup: { visits: number; signupPage: number; done: number };
  /** 공고 상세를 본 방문 → 지원 창을 연 방문 → 지원 완료 */
  apply: { postingPage: number; opened: number; done: number };
  /** 세션 시간 · 사람 수 (#189) — 서버 배포 전 응답에는 없을 수 있음 */
  engagement?: VisitEngagement;
  /** 최근 12개월 (새 달부터, 기록 없는 달은 빠짐) */
  months?: VisitMonthRow[];
}

export interface VisitFlowQuery {
  from?: string;
  to?: string;
  /** 없으면 전체 */
  loggedIn?: boolean;
  locale?: "ko" | "en";
}

/** 비율 (0~100, 소수 첫째 자리). 분모가 0 이면 null */
export function pct(n: number, of: number): number | null {
  return of > 0 ? Math.round((n / of) * 1000) / 10 : null;
}

/** 이탈률 = 그 화면에서 나간 방문 / 그 화면을 연 수 */
export const exitRate = (p: VisitPageRow) => pct(p.exits, p.views);

/** 초 → "11분 12초" · "45초" · "1시간 5분". 분모가 0 이면 "-" */
export function durationText(sec: number, of = 1): string {
  if (of <= 0) return "-";
  const t = Math.round(sec / of);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분 ${s}초`;
  return `${s}초`;
}

/** 나누기 (소수 첫째 자리). 분모가 0 이면 "-" */
export function perText(n: number, of: number): string {
  return of > 0 ? (n / of).toFixed(1) : "-";
}

/** 한국 날짜 YYYY-MM-DD (오늘에서 days 만큼 전) */
export function kstDate(daysAgo = 0, now = new Date()): string {
  const d = new Date(now.getTime() + 9 * 3600_000 - daysAgo * 86400_000);
  return d.toISOString().slice(0, 10);
}

const P = (path: string, views: number, entries: number, exits: number, bounces: number): VisitPageRow => ({
  path, views, entries, exits, bounces,
});

const MOCK_PAGES: VisitPageRow[] = [
  P("/", 1240, 610, 280, 190),
  P("/postings", 820, 120, 150, 40),
  P("/postings/:id", 760, 340, 300, 210),
  P("/players", 540, 60, 110, 25),
  P("/players/:id", 480, 210, 230, 150),
  P("/clans", 300, 40, 70, 20),
  P("/tournaments", 260, 90, 80, 45),
  P("/signup", 210, 30, 120, 15),
  P("/login", 190, 25, 40, 10),
  P("/orgs/:id", 150, 60, 70, 40),
  P("/about", 80, 20, 30, 12),
  P("/signup/social", 40, 0, 12, 0),
];

/** 목업 — 거르기에 따라 숫자만 줄여서 보여 줘요 */
export function mockVisitFlow(q: VisitFlowQuery): VisitFlow {
  const k = (q.loggedIn === true ? 0.25 : q.loggedIn === false ? 0.75 : 1) * (q.locale === "en" ? 0.1 : q.locale === "ko" ? 0.9 : 1);
  const s = (n: number) => Math.round(n * k);
  const pages = MOCK_PAGES.map((p) => P(p.path, s(p.views), s(p.entries), s(p.exits), s(p.bounces)));
  const sum = (f: (p: VisitPageRow) => number) => pages.reduce((a, p) => a + f(p), 0);
  const to = q.to ?? kstDate(0);
  const from = q.from ?? kstDate(6);
  return {
    from,
    to,
    rawFrom: from,
    visits: sum((p) => p.entries),
    views: sum((p) => p.views),
    bounces: sum((p) => p.bounces),
    pages,
    referrers: [
      { host: null, visits: s(700) },
      { host: "google.com", visits: s(420) },
      { host: "discord.com", visits: s(210) },
      { host: "naver.com", visits: s(120) },
      { host: "x.com", visits: s(60) },
      { host: "youtube.com", visits: s(40) },
    ],
    signup: { visits: sum((p) => p.entries), signupPage: s(180), done: s(42) },
    apply: { postingPage: s(520), opened: s(95), done: s(61) },
    engagement: {
      visits: sum((p) => p.entries),
      views: sum((p) => p.views),
      durationSec: s(610) * 290,
      visitors: s(430),
      returning: s(186),
      visitorViews: s(4400),
      visitorDurationSec: s(430) * 672,
    },
    months: [
      { month: `${to.slice(0, 7)}-01`, visitors: 1830, returning: 790, visits: 4100, views: 18900, durationSec: 4100 * 300 },
      { month: "2026-11-01", visitors: 1520, returning: 610, visits: 3500, views: 15200, durationSec: 3500 * 280 },
    ],
  };
}

/** 통계 · 조회수에서 빼는 관리자 IP (lftall-api #195). 관리자 계정으로 쓰면 서버가 자동으로 기억, 30일 안 쓰면 지워짐 */
export interface AdminIp {
  ip: string;
  /** ISO 8601 */
  firstSeenAt: string;
  /** ISO 8601 — 이 IP 로 관리자 계정을 마지막으로 쓴 때 (한 시간 단위) */
  lastSeenAt: string;
}

/** 목업 — 지우면 이 목록에서 빠져요 (새로고침하면 되살아남) */
export const mockAdminIps: AdminIp[] = [
  { ip: "211.36.142.17", firstSeenAt: "2026-12-01T01:20:00Z", lastSeenAt: new Date(Date.now() - 20 * 60_000).toISOString() },
  { ip: "223.38.90.4", firstSeenAt: "2026-12-10T11:05:00Z", lastSeenAt: "2026-12-12T13:40:00Z" },
];
