/**
 * 목록 정렬 (lftall-api #156) — 선수 · 구단 공고 · 클랜 모집 · 대회 목록의 ?sort=
 * "default" = 목록마다 정해 둔 기본 순서 (주소 · 서버에 안 보냄), latest = 최신순, popular = 인기순(조회수 많은 순)
 */
export type SortKey = "default" | "latest" | "popular";

/** 기본이 마감 임박순인 목록 (구단 공고 · 대회) */
export const DEADLINE_SORTS: [SortKey, string][] = [
  ["default", "마감 임박순"],
  ["latest", "최신순"],
  ["popular", "인기순"],
];

/** 기본이 최신순인 목록 (선수 · 클랜 모집) */
export const LATEST_SORTS: [SortKey, string][] = [
  ["default", "최신순"],
  ["popular", "인기순"],
];

/** 주소의 ?sort= → SortKey (모르는 값은 기본) */
export function sortFromParam(v: string | string[] | undefined): SortKey {
  const s = Array.isArray(v) ? v[0] : v;
  return s === "latest" || s === "popular" ? s : "default";
}

/** 주소 · 서버로 보낼 값 — 기본이면 null (안 보냄) */
export function sortParam(s: SortKey | undefined): string | null {
  return s && s !== "default" ? s : null;
}

/** 목업 모드용 — 화면에서 같은 순서로. 기본 순서는 원래 배열 그대로 둠 */
export function sortLocal<T>(
  list: T[],
  s: SortKey | undefined,
  at: (x: T) => string | undefined,
  views: (x: T) => number | undefined
): T[] {
  if (!s || s === "default") return list;
  const latest = (a: T, b: T) => (at(b) ?? "").localeCompare(at(a) ?? "");
  return [...list].sort(s === "latest" ? latest : (a, b) => (views(b) ?? 0) - (views(a) ?? 0) || latest(a, b));
}
