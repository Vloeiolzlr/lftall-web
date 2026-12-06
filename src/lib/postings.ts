import { GameTitle, JobPosting, PostingKind, PostingLevel } from "./types";
import { SortKey, sortFromParam, sortParam } from "./list-sort";

/** 공고의 모집 포지션 전부 — positions 가 없는 예전 응답 · 목업은 [position] (lftall-api #121) */
export function postingPositions(p: Pick<JobPosting, "position" | "positions">): string[] {
  return p.positions?.length ? p.positions : [p.position];
}

// 필터 축의 단일 소스. 게임 타이틀마다 포지션 세트가 다릅니다.
export const GAMES: GameTitle[] = ["오버워치 2", "발로란트", "리그 오브 레전드"];

export const POSITIONS: Record<GameTitle, string[]> = {
  "오버워치 2": ["탱커", "딜러", "힐러"],
  발로란트: ["타격대", "척후대", "감시자", "전략가"],
  "리그 오브 레전드": ["탑", "미드", "정글", "서포터", "원딜"],
};

// 티어 단계 — 오버워치 5→1 · 발로란트 1→3 · 롤 4→1. 단계가 없는 최상위 티어는 NO_DIV
export const TIER_DIVS: Record<GameTitle, string[]> = { "오버워치 2": ["5", "4", "3", "2", "1"], 발로란트: ["1", "2", "3"], "리그 오브 레전드": ["4", "3", "2", "1"] };
const NO_DIV: Partial<Record<GameTitle, string[]>> = { 발로란트: ["레디언트"], "리그 오브 레전드": ["마스터", "그랜드마스터", "챌린저"] };
export const hasTierDiv = (game: GameTitle | "all", tier: string) => game !== "all" && tier !== "all" && !(NO_DIV[game] ?? []).includes(tier);
/** "그랜드마스터" + "4" → "그랜드마스터 4" (단계 없는 티어·미입력은 티어만) */
export const tierText = (game: GameTitle | "all", tier: string, div?: string) =>
  tier === "all" ? "" : hasTierDiv(game, tier) && div && div !== "all" ? `${tier} ${div}` : tier;
/** 포지션별로 랭크가 따로 있는 게임 (역할 고정 경쟁전) */
export const ROLE_RANKED: GameTitle[] = ["오버워치 2"];

// 요구 티어도 타이틀마다 체계가 다릅니다.
export const TIERS: Record<GameTitle, string[]> = {
  "오버워치 2": ["골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챔피언"],
  발로란트: ["골드", "플래티넘", "다이아몬드", "초월자", "불멸", "레디언트"],
  "리그 오브 레전드": ["골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챌린저"],
};

/** 선수 외 직군 — 인게임 포지션과 축을 분리합니다(티어로 평가되지 않기 때문). */
export const STAFF_POSITIONS = ["감독", "코치", "분석가", "매니저", "스트리밍 · 미디어"];

/** 스태프 공고의 요구 경력 — 요구 티어 자리를 대체합니다. */
export const CAREERS = ["무관", "1년 이상", "3년 이상", "프로팀 경험"];

// 지역 — 구단 · 클랜과 같은 4개 권역 (실서비스 값: KR · ASIA · NA · EU)
export const REGIONS = ["한국", "아시아", "북미", "유럽"];
// "기타" 는 직접 입력 (employmentDetail) — 목록 필터 칩에도 같이 나옵니다 (#105)
export const EMPLOYMENT_TYPES = ["정규", "계약", "트라이아웃", "기타"] as const;

export const LEVELS: { value: "all" | PostingLevel; label: string; desc: string }[] = [
  { value: "all", label: "전체", desc: "프로·아마추어 공고 모두" },
  { value: "PRO", label: "프로", desc: "구단 정식 로스터 · 계약 조건 명시" },
  { value: "AMATEUR", label: "아마추어", desc: "클럽 · 대학 게임단 · 오픈 디비전" },
];

export const GAME_CODE: Record<GameTitle, string> = {
  "오버워치 2": "OW2",
  발로란트: "VAL",
  "리그 오브 레전드": "LOL",
};

export interface PostingFilters {
  query: string;
  /** 선수 공고 / 스태프(감독·코치·분석가·매니저) 공고 */
  kind: PostingKind;
  level: "all" | PostingLevel;
  game: "all" | GameTitle;
  position: string; // "all" | 포지션
  region: string; // "all" | 지역
  types: string[];
  includeClosed: boolean;
  /** 정렬 (#129) — 없으면 기본 = 마감 임박순 */
  sort?: SortKey;
}

/** 서버 모드 탭 건수 — 구분(선수 · 스태프) · 레벨(전체 · 프로 · 아마추어) 탭을 눌렀을 때 나올 공고 수 */
export interface PostingCounts {
  kind: Record<PostingKind, number>;
  level: Record<"all" | PostingLevel, number>;
}

export const EMPTY_FILTERS: PostingFilters = {
  query: "",
  kind: "PLAYER",
  level: "all",
  game: "all",
  position: "all",
  region: "all",
  types: [],
  includeClosed: false,
};

// skip 에 담긴 축만 제외하고 같은 조건을 적용합니다.
// 탭·칩의 건수가 "그것을 클릭한 결과"와 항상 일치하게 만드는 장치입니다.
export function matchesExcept(f: PostingFilters, skip: (keyof PostingFilters)[] = []) {
  const q = f.query.trim().toLowerCase();
  return (p: JobPosting) =>
    (skip.includes("kind") || (p.kind ?? "PLAYER") === f.kind) &&
    (skip.includes("level") || f.level === "all" || p.level === f.level) &&
    (skip.includes("game") || f.game === "all" || p.gameTitle === f.game) &&
    (skip.includes("position") || f.position === "all" || postingPositions(p).includes(f.position)) &&
    (skip.includes("region") || f.region === "all" || p.region === f.region) &&
    (skip.includes("types") || f.types.length === 0 || f.types.includes(p.employmentType)) &&
    (f.includeClosed || p.status === "OPEN") &&
    (q === "" || (p.title + p.org.name).toLowerCase().includes(q));
}

export function toQueryString(f: PostingFilters) {
  const qs: string[] = [];
  qs.push(`kind=${f.kind}`);
  if (f.level !== "all") qs.push(`level=${f.level}`);
  if (f.game !== "all") qs.push(`game=${GAME_CODE[f.game]}`);
  if (f.position !== "all") qs.push(`position=${encodeURIComponent(f.position)}`);
  if (f.region !== "all") qs.push(`region=${encodeURIComponent(f.region)}`);
  if (f.types.length) qs.push(`type=${f.types.join(",")}`);
  if (f.includeClosed) qs.push("status=all");
  if (f.query.trim()) qs.push(`q=${encodeURIComponent(f.query.trim())}`);
  const sort = sortParam(f.sort);
  if (sort) qs.push(`sort=${sort}`);
  return qs.length ? `?${qs.join("&")}` : "";
}

export function hasActiveFilters(f: PostingFilters) {
  return (
    f.query.trim() !== "" ||
    f.kind !== "PLAYER" ||
    f.level !== "all" ||
    f.game !== "all" ||
    f.position !== "all" ||
    f.region !== "all" ||
    f.types.length > 0 ||
    f.includeClosed
  );
}

// 마감 임박순 고정 정렬(마감일 없는 상시모집은 뒤로).
export function byDeadline(a: JobPosting, b: JobPosting) {
  return (a.deadline ?? "9999-12-31").localeCompare(b.deadline ?? "9999-12-31");
}

/** "YYYY-MM-DD" 를 로컬 자정으로 파싱합니다. new Date("2026-09-30") 은 UTC 로 읽혀 KST 에서 하루 밀립니다. */
function localDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** 서버 시각(UTC ISO "2026-10-12T04:20:15Z") → 내 시간대 날짜 "2026-10-12". 이미 날짜만 있으면 그대로 (목업) */
export function dayOf(iso: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** 시각이 아니라 날짜(자정) 기준으로만 비교해, 렌더 시간에 따라 라벨이 바뀌지 않게 합니다. */
export function ddayLabel(p: JobPosting, today = new Date()) {
  if (p.status === "CLOSED") return { label: "마감", tone: "closed" as const };
  if (!p.deadline) return { label: "상시모집", tone: "neutral" as const };
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diff = Math.round((localDay(p.deadline).getTime() - midnight.getTime()) / 86400000);
  if (diff <= 0) return { label: "마감", tone: "closed" as const };
  return { label: `D-${diff}`, tone: diff <= 7 ? ("urgent" as const) : ("neutral" as const) };
}

/* ─────────── URL ↔ 필터 (화면과 서버가 공유하는 단일 규약) ─────────── */

const CODE_TO_GAME: Record<string, GameTitle> = Object.fromEntries(
  (Object.entries(GAME_CODE) as [GameTitle, string][]).map(([g, c]) => [c, g])
) as Record<string, GameTitle>;

export type RawSearchParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** ?level=PRO&game=OW2&position=탱커&region=서울&type=정규,계약&status=all&q=... → 필터 */
export function filtersFromSearchParams(sp: RawSearchParams): PostingFilters {
  const kind = one(sp.kind);
  const gameCode = one(sp.game);
  const types = one(sp.type);
  return {
    query: one(sp.q) ?? "",
    kind: kind === "STAFF" ? "STAFF" : "PLAYER",
    level: (one(sp.level) as PostingFilters["level"]) ?? "all",
    game: gameCode && CODE_TO_GAME[gameCode] ? CODE_TO_GAME[gameCode] : "all",
    position: one(sp.position) ?? "all",
    region: one(sp.region) ?? "all",
    types: types ? types.split(",").filter(Boolean) : [],
    includeClosed: one(sp.status) === "all",
    sort: sortFromParam(sp.sort),
  };
}

/** 필터 → URLSearchParams (toQueryString 과 같은 파라미터 이름) */
export function toSearchParams(f: PostingFilters) {
  return new URLSearchParams(toQueryString(f).replace(/^\?/, ""));
}

/** 비슷한 공고 — 같은 구분·게임·포지션의 다른 구단 공고(모집 중) 우선, 모자라면 같은 게임으로 채웁니다.
 *  실서비스: GET /api/postings?kind=…&game=…&position=…&excludeOrg=…&status=OPEN&sort=deadline&limit=4 */
export function pickSimilar(all: JobPosting[], base: JobPosting, limit = 4): JobPosting[] {
  const kind = base.kind ?? "PLAYER";
  const pool = all
    .filter((p) => p.postingId !== base.postingId && p.org.orgId !== base.org.orgId && p.status !== "CLOSED")
    .filter((p) => (p.kind ?? "PLAYER") === kind && p.gameTitle === base.gameTitle)
    .sort(byDeadline);
  // 포지션이 하나라도 겹치면 같은 포지션으로 봅니다
  const wanted = postingPositions(base);
  const overlaps = (p: JobPosting) => postingPositions(p).some((x) => wanted.includes(x));
  const same = pool.filter(overlaps);
  const rest = pool.filter((p) => !overlaps(p));
  return [...same, ...rest].slice(0, limit);
}
