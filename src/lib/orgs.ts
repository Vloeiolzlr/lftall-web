import { GameTitle } from "./types";
import type { OrgListFilters } from "./api";

// 구단 온보딩 선택지의 단일 소스입니다.
/** 소속 리그 — 실제 리그 이름은 지역·시즌마다 달라 1부 · 2부 · 아마추어로만 받습니다 (1·2부 = 프로) */
export type OrgTier = "TIER1" | "TIER2" | "AMATEUR";
export const ORG_TIERS: { value: OrgTier; title: string; desc: string; level: "PRO" | "AMATEUR" }[] = [
  { value: "TIER1", title: "1부", desc: "지역 최상위 프로 리그 소속", level: "PRO" },
  { value: "TIER2", title: "2부", desc: "하위 프로 · 챌린저스 리그 소속", level: "PRO" },
  { value: "AMATEUR", title: "아마추어", desc: "대학 게임단 · 오픈 대회 · 동아리", level: "AMATEUR" },
];
export const orgTierLabel = (v: string) => ORG_TIERS.find((t) => t.value === v)?.title ?? v;

/** 활동 지역 — 클랜 서버와 같은 값 */
export const ORG_AREAS: [string, string][] = [
  ["KR", "한국"],
  ["ASIA", "아시아"],
  ["NA", "북미"],
  ["EU", "유럽"],
];
export const orgAreaLabel = (v: string) => ORG_AREAS.find((a) => a[0] === v)?.[1] ?? v;

export const ORG_LINK_KINDS = ["X", "YouTube", "치지직", "웹사이트", "기타"];

export type VerifyRoute = "BUSINESS" | "LEAGUE" | "LATER";

/* ─────────── 구단 찾기 (/orgs) 필터 ───────────
 * 서버 페이지(app/orgs/page.tsx)와 OrgsBrowser 가 함께 쓰므로 "use client" 파일이 아닌 여기 둡니다. */
export const ORG_PAGE_SIZE = 20;
export const ORG_GAMES: GameTitle[] = ["오버워치 2", "발로란트", "리그 오브 레전드"];
export const EMPTY_ORG_FILTERS: OrgListFilters = { game: "all", level: "all", q: "" };

type RawParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** URL → 필터 (?game=발로란트&level=PRO&q=gen) */
export function orgFiltersFromSearchParams(sp: RawParams): OrgListFilters {
  const game = one(sp.game);
  const level = one(sp.level);
  return {
    game: (ORG_GAMES as string[]).includes(game) ? (game as GameTitle) : "all",
    level: level === "PRO" || level === "AMATEUR" ? level : "all",
    q: one(sp.q).slice(0, 40),
  };
}

/** 필터 → URL 쿼리 */
export function orgSearchParams(f: OrgListFilters) {
  const p = new URLSearchParams();
  if (f.game !== "all") p.set("game", f.game);
  if (f.level !== "all") p.set("level", f.level);
  if (f.q.trim()) p.set("q", f.q.trim());
  return p;
}
