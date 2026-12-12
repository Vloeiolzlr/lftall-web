import { GameTitle, PlayerSummary, PostingKind, PostingLevel, RankServer } from "./types";
import { GAME_CODE, RawSearchParams } from "./postings";
import { SortKey, sortFromParam, sortParam } from "./list-sort";

export interface PlayerFilters {
  kind: PostingKind;
  query: string;
  game: "all" | GameTitle;
  position: string;
  tier: string;
  region: string;
  levels: PostingLevel[];
  openOnly: boolean;
  /** 정렬 (#129) — 없으면 기본 = 최신순(최근 수정순), popular = 인기순 */
  sort?: SortKey;
}

export const EMPTY_PLAYER_FILTERS: PlayerFilters = {
  kind: "PLAYER",
  query: "",
  game: "all",
  position: "all",
  tier: "all",
  region: "all",
  levels: [],
  openOnly: false,
};

const CODE_TO_GAME: Record<string, GameTitle> = Object.fromEntries(
  (Object.entries(GAME_CODE) as [GameTitle, string][]).map(([g, c]) => [c, g])
) as Record<string, GameTitle>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** ?kind=STAFF&game=OW2&position=탱커&tier=마스터&region=서울&level=PRO,AMATEUR&open=true&q=... → 필터 */
export function playerFiltersFromSearchParams(sp: RawSearchParams): PlayerFilters {
  const gameCode = one(sp.game);
  const levels = one(sp.level);
  return {
    kind: one(sp.kind) === "STAFF" ? "STAFF" : "PLAYER",
    query: one(sp.q) ?? "",
    game: gameCode && CODE_TO_GAME[gameCode] ? CODE_TO_GAME[gameCode] : "all",
    position: one(sp.position) ?? "all",
    tier: one(sp.tier) ?? "all",
    region: one(sp.region) ?? "all",
    levels: levels
      ? (levels.split(",").filter((v) => v === "PRO" || v === "AMATEUR") as PostingLevel[])
      : [],
    openOnly: one(sp.open) === "true",
    sort: sortFromParam(sp.sort) === "popular" ? "popular" : "default",
  };
}

export function playerQueryString(f: PlayerFilters) {
  const qs = [`kind=${f.kind}`];
  if (f.game !== "all") qs.push(`game=${GAME_CODE[f.game]}`);
  if (f.position !== "all") qs.push(`position=${encodeURIComponent(f.position)}`);
  if (f.tier !== "all") qs.push(`tier=${encodeURIComponent(f.tier)}`);
  if (f.region !== "all") qs.push(`region=${encodeURIComponent(f.region)}`);
  if (f.levels.length) qs.push(`level=${f.levels.join(",")}`);
  if (f.openOnly) qs.push("open=true");
  if (f.query.trim()) qs.push(`q=${encodeURIComponent(f.query.trim())}`);
  const sort = sortParam(f.sort);
  if (sort) qs.push(`sort=${sort}`);
  return `?${qs.join("&")}`;
}

export function playerSearchParams(f: PlayerFilters) {
  return new URLSearchParams(playerQueryString(f).replace(/^\?/, ""));
}

export function hasActivePlayerFilters(f: PlayerFilters) {
  return (
    f.query.trim() !== "" ||
    f.game !== "all" ||
    f.position !== "all" ||
    f.tier !== "all" ||
    f.region !== "all" ||
    f.levels.length > 0 ||
    f.openOnly
  );
}

// ─────────── 랭크 점수 · 서버 (#174, lftall-api #187) ───────────

/** 점수를 넣는 티어 — 발로란트 불멸 · 레디언트(RR), 롤 마스터 이상(LP). 오버워치는 없음 (서버 규칙과 같아요) */
const POINT_TIERS: Partial<Record<GameTitle, string[]>> = {
  발로란트: ["불멸", "레디언트"],
  "리그 오브 레전드": ["마스터", "그랜드마스터", "챌린저"],
};
/** 점수 단위 — 게임 안 표기 그대로라 영어 화면도 같아요 */
export const RANK_UNIT: Partial<Record<GameTitle, string>> = { 발로란트: "RR", "리그 오브 레전드": "LP" };
/** 게임마다 고를 수 있는 랭크 서버. 오버워치는 서버가 하나라 없음 */
export const RANK_SERVERS: Partial<Record<GameTitle, RankServer[]>> = {
  발로란트: ["KR", "AP"],
  "리그 오브 레전드": ["KR", "OTHER"],
};
/** 서버 코드 → 화면 값 (영어 이름은 i18n/labels.ts) */
export const RANK_SERVER_NAME: Record<RankServer, string> = { KR: "한국 서버", AP: "아시아태평양 서버", OTHER: "기타 서버" };

/** 이 티어가 점수를 받는지 — "불멸 3" 처럼 단계가 붙어 와도 봐요 */
export function hasRankPoints(game: GameTitle | "all", tier?: string | null): boolean {
  if (game === "all" || !tier) return false;
  return (POINT_TIERS[game] ?? []).includes(tier.replace(/ \d$/, ""));
}

/** 티어 옆에 붙일 조각 — ["812 RR", "한국 서버"]. 값이 없거나 그 게임 · 티어에 안 맞으면 빠져요
 *  화면에서는 서버 이름만 L() 로 바꿔 " · " 로 이어 붙이면 돼요 */
export function rankExtras(
  game: GameTitle | "all",
  tier: string | null | undefined,
  points?: number | null,
  server?: string | null,
): { points?: string; server?: string } {
  const out: { points?: string; server?: string } = {};
  if (points != null && hasRankPoints(game, tier) && game !== "all") out.points = `${points} ${RANK_UNIT[game]}`;
  if (server && game !== "all" && (RANK_SERVERS[game] ?? []).includes(server as RankServer))
    out.server = RANK_SERVER_NAME[server as RankServer];
  return out;
}

/** 가능 포지션 "감시자 · 전략가" → ["감시자", "전략가"] (lftall-api #128). 쉼표 · 가운뎃점 모두 나눕니다 */
export function splitSubPositions(s?: string | null): string[] {
  return (s ?? "").split(/[·,]/).map((x) => x.trim()).filter(Boolean);
}

/** 화면 표시 — "감시자 (전략가 · 척후대 가능)". 가능 포지션이 없으면 주 포지션만
 *  영어 화면은 label(값 이름) · wrap(괄호 안 문구)을 넘겨요 → "Sentinel (also Controller · Initiator)" */
export function positionWithSubs(
  position: string,
  subPositions?: string | null,
  label: (v: string) => string = (v) => v,
  wrap: (list: string) => string = (list) => `${list} 가능`,
): string {
  const subs = splitSubPositions(subPositions).filter((x) => x !== position);
  return subs.length ? `${label(position)} (${wrap(subs.map(label).join(" · "))})` : label(position);
}

/** skip 에 담긴 축만 제외하고 같은 조건을 적용합니다 — 탭 건수가 클릭 결과와 항상 일치하게 만드는 장치입니다. */
export function matchesPlayerExcept(f: PlayerFilters, skip: (keyof PlayerFilters)[] = []) {
  const q = f.query.trim().toLowerCase();
  const on = (k: keyof PlayerFilters) => !skip.includes(k);
  return (p: PlayerSummary) =>
    (!on("kind") || p.kind === f.kind) &&
    (!on("game") || f.game === "all" || p.gameTitle === f.game) &&
    // 가능 포지션도 잡습니다 — 감시자 + 전략가 가능인 선수는 "전략가" 필터에도 나와요 (#103)
    (!on("position") || f.position === "all" || p.position === f.position || splitSubPositions(p.subPositions).includes(f.position)) &&
    (!on("tier") || f.tier === "all" || p.tier === f.tier) &&
    (!on("region") || f.region === "all" || p.region === f.region) &&
    (!on("levels") || f.levels.length === 0 || f.levels.includes(p.level)) &&
    (!on("openOnly") || !f.openOnly || p.openToOffers) &&
    (!q ||
      p.nickname.toLowerCase().includes(q) ||
      (p.picks ?? "").toLowerCase().includes(q) ||
      // 캐릭터 이름 (한국어 · 영어) 으로도 찾기 (#151)
      (p.characters ?? []).some((c) => c.name.toLowerCase().includes(q) || c.nameEn.toLowerCase().includes(q)));
}

/** 비슷한 선수 — 같은 게임·포지션의 다른 사람 우선, 모자라면 같은 게임으로 채웁니다. 제안 받는 사람을 앞에 둡니다.
 *  실서비스: GET /api/players?kind=…&game=…&position=…&exclude=…&limit=4 */
export function pickSimilarPlayers(
  all: PlayerSummary[],
  base: { playerId: string; gameTitle: string; position: string; kind?: PostingKind },
  limit = 4
): PlayerSummary[] {
  const kind = base.kind ?? "PLAYER";
  const pool = all
    .filter((p) => p.playerId !== base.playerId && p.kind === kind && p.gameTitle === base.gameTitle)
    .sort((a, b) => Number(b.openToOffers) - Number(a.openToOffers));
  const same = pool.filter((p) => p.position === base.position);
  const rest = pool.filter((p) => p.position !== base.position);
  return [...same, ...rest].slice(0, limit);
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** 유튜브 영상 주소 → 썸네일 주소. youtu.be · watch?v= · shorts · embed · live 를 알아보고, 유튜브가 아니면 undefined */
export function youtubeThumbOf(url?: string): string | undefined {
  if (!url) return undefined;
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return undefined;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null | undefined;
  if (host === "youtu.be") id = u.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [first, second] = u.pathname.split("/").filter(Boolean);
    id = first === "watch" ? u.searchParams.get("v") : ["shorts", "embed", "live", "v"].includes(first) ? second : undefined;
  }
  return id && YOUTUBE_ID.test(id) ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined;
}

/** 하이라이트 썸네일을 안 올렸을 때 — 링크 중 첫 유튜브 영상의 썸네일 */
export function firstYoutubeThumb(links: { url?: string }[]): string | undefined {
  for (const l of links) {
    const thumb = youtubeThumbOf(l.url);
    if (thumb) return thumb;
  }
  return undefined;
}
