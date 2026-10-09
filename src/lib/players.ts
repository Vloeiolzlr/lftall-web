import { GameTitle, PlayerSummary, PostingKind, PostingLevel } from "./types";
import { GAME_CODE, RawSearchParams } from "./postings";

export interface PlayerFilters {
  kind: PostingKind;
  query: string;
  game: "all" | GameTitle;
  position: string;
  tier: string;
  region: string;
  levels: PostingLevel[];
  openOnly: boolean;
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

/** skip 에 담긴 축만 제외하고 같은 조건을 적용합니다 — 탭 건수가 클릭 결과와 항상 일치하게 만드는 장치입니다. */
export function matchesPlayerExcept(f: PlayerFilters, skip: (keyof PlayerFilters)[] = []) {
  const q = f.query.trim().toLowerCase();
  const on = (k: keyof PlayerFilters) => !skip.includes(k);
  return (p: PlayerSummary) =>
    (!on("kind") || p.kind === f.kind) &&
    (!on("game") || f.game === "all" || p.gameTitle === f.game) &&
    (!on("position") || f.position === "all" || p.position === f.position) &&
    (!on("tier") || f.tier === "all" || p.tier === f.tier) &&
    (!on("region") || f.region === "all" || p.region === f.region) &&
    (!on("levels") || f.levels.length === 0 || f.levels.includes(p.level)) &&
    (!on("openOnly") || !f.openOnly || p.openToOffers) &&
    (!q || p.nickname.toLowerCase().includes(q) || (p.picks ?? "").toLowerCase().includes(q));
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
