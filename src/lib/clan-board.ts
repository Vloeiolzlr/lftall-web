// 대전 게시판 — 상대 구함 · 용병 구함 · 용병 지원
// 실서비스: GET /api/board/games (선수) · GET /api/board (누구나) · POST /api/board · POST/DELETE /api/board/{id}/apply
// 서버는 startsAt(ISO) · format · rank · warMatches 와 게임 코드만 보내고, 화면 문구 · 게임 설정은 여기서 만듭니다 (#29 결정)

export type BoardKind = "MATCH" | "MERC_WANTED" | "MERC_OFFER";
/** 게임마다 포지션이 달라 문자열로 둡니다 (오버워치: 탱커·딜러·힐러 · 발로란트: 타격대·척후대·감시자·전략가) */
export type BoardPosition = string;
/** [닉네임, 포지션, 티어+단계] */
export type RosterMember = [string, BoardPosition, string];

export interface BoardPost {
  id: string;
  kind: BoardKind;
  league: string;
  title: string;
  /** 표시용 일시 (예: "오늘 21:00", "10.11(토) 15:00") */
  when: string;
  /** 경기까지 남은 시간 */
  hoursLeft: number;
  meta: string;
  needs: BoardPosition[];
  body: string;
  author: string;
  /** 클랜 글이면 태그, 선수 글이면 빈 값 */
  tag: string;
  authorMeta: string;
  /** 상대 구함: 예상 출전 명단 · 용병 구함: 확정된 명단 */
  roster?: RosterMember[];
  /** 용병 구함: 원하는 최소 티어 */
  minTier?: string;
  /** 용병 지원: 프로필 기준 포지션 티어 */
  mercTier?: [BoardPosition, string];
  mine?: boolean;
  /** 작성자 클랜 · 선수 화면 (서버가 줄 때만) */
  href?: string;
  /** 경기 시각 (ISO) — 서버 연결일 때만 */
  startsAt?: string;
  /** 상대 구함: 보는 클랜과 승강전 조건이 맞으면 서버가 true (우리 리그 1위 ↔ 글쓴 클랜이 위 리그 최하위, 두 리그 10팀 이상) */
  promo?: boolean;
}

/** 글 종류 — 한국어 문구 (영어는 messages board.kind.*) */
export const BOARD_KIND: Record<BoardKind, { label: string; cls: string; cta: string; sub: string }> = {
  MATCH: { label: "상대 구함", cls: "bg-accent-soft text-accent", cta: "대전 신청", sub: "스크림·매치 상대" },
  MERC_WANTED: { label: "용병 구함", cls: "bg-ink text-bg", cta: "용병 신청", sub: "오늘 빈 자리 채우기" },
  MERC_OFFER: { label: "용병 지원", cls: "bg-surface-2 text-ink", cta: "함께하자고 제안", sub: "내가 용병으로 뛰기" },
};
export const BOARD_LEAGUES = ["골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챔피언"];
export const BOARD_POSITIONS: BoardPosition[] = ["탱커", "딜러", "힐러"];
export const POS_SHORT: Record<string, string> = { 탱커: "탱", 딜러: "딜", 힐러: "힐" };
export const MIN_TIERS = ["상관없음", "다이아몬드 1", "마스터 3", "마스터 1", "그랜드마스터 3"];
export const TIER_LEAGUE: Record<string, string> = {
  골드: "골드", 플래티넘: "플래티넘", 에메랄드: "에메랄드", 다이아몬드: "다이아몬드", 마스터: "마스터", 그랜드마스터: "그랜드마스터", 챔피언: "챔피언",
};

/* ── 게임별 게시판 설정 ── */
export interface BoardGame {
  /** 서버 코드 OW2 · VAL · LOL (글쓰기 요청에 보냄) */
  code: string;
  game: string;
  logo: string;
  server: string;
  leagues: string[];
  positions: BoardPosition[];
  posShort: Record<string, string>;
  /** 낮은 → 높은 순서 */
  tiers: string[];
  /** 티어당 단계 수 — 오버워치 5 · 발로란트 3. 최상위 티어는 단계 없음 */
  steps: number;
  minTiers: string[];
  tierLeague: Record<string, string>;
  formats: string[];
  /** 게임 칩 옆 짧은 명단 규칙 */
  hint: string;
  ph: { merc: string; body: string };
}

export const OW_BOARD: BoardGame = {
  code: "OW2", game: "오버워치 2", logo: "/games/ow2.png", server: "KR",
  leagues: BOARD_LEAGUES, positions: BOARD_POSITIONS, posShort: POS_SHORT,
  tiers: ["골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챔피언"], steps: 5,
  minTiers: MIN_TIERS, tierLeague: TIER_LEAGUE,
  formats: ["3판 2선승", "5판 3선승"], hint: "탱커 1 · 딜러 2 · 힐러 2",
  ph: { merc: "예) 아나·키리코 주로 하고, 디코 음성 가능해요", body: "예) 주 영웅, 가능한 시간, 음성 가능 여부" },
};
export const VAL_BOARD: BoardGame = {
  code: "VAL", game: "발로란트", logo: "/games/valorant.svg", server: "KR",
  leagues: ["골드", "플래티넘", "다이아몬드", "초월자", "불멸", "레디언트"],
  positions: ["타격대", "척후대", "감시자", "전략가"],
  posShort: { 타격대: "타격", 척후대: "척후", 감시자: "감시", 전략가: "전략" },
  tiers: ["골드", "플래티넘", "다이아몬드", "초월자", "불멸", "레디언트"], steps: 3,
  minTiers: ["상관없음", "다이아몬드 1", "초월자 3", "초월자 1", "불멸 3"],
  tierLeague: { 골드: "골드", 플래티넘: "플래티넘", 다이아몬드: "다이아몬드", 초월자: "초월자", 불멸: "불멸", 레디언트: "레디언트" },
  formats: ["단판", "3판 2선승"], hint: "역할 상관없이 5명 · 역할은 참고로만 보여요",
  ph: { merc: "예) 킬조이·사이퍼 주로 하고, 디코 음성 가능해요", body: "예) 주 요원, 가능한 시간, 음성 가능 여부" },
};

export const LOL_BOARD: BoardGame = {
  code: "LOL", game: "리그 오브 레전드", logo: "/games/lol.png", server: "KR",
  leagues: ["골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챌린저"],
  positions: ["탑", "정글", "미드", "원딜", "서포터"],
  posShort: { 탑: "탑", 정글: "정글", 미드: "미드", 원딜: "원딜", 서포터: "서폿" },
  tiers: ["골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챌린저"], steps: 4,
  minTiers: ["상관없음", "에메랄드 1", "다이아몬드 4", "다이아몬드 1", "마스터"],
  tierLeague: { 골드: "골드", 플래티넘: "플래티넘", 에메랄드: "에메랄드", 다이아몬드: "다이아몬드", 마스터: "마스터", 그랜드마스터: "그랜드마스터", 챌린저: "챌린저" },
  formats: ["단판", "3판 2선승", "5판 3선승"], hint: "탑 · 정글 · 미드 · 원딜 · 서포터 1명씩",
  ph: { merc: "예) 정글 주로 하고, 디코 음성 가능해요", body: "예) 주 챔피언, 가능한 시간, 음성 가능 여부" },
};
/** 서버 게임 코드 → 게시판 설정 */
export const BOARD_CFG: Record<string, BoardGame> = { OW2: OW_BOARD, VAL: VAL_BOARD, LOL: LOL_BOARD };

/* ── 티어 점수 (티어 × 단계 수 + 단계) — 평균은 점수로 계산해 다시 "마스터 3" 으로 ── */
export const tierScore = (t: string, g: BoardGame = OW_BOARD) => {
  const [n, d] = t.split(" ");
  return g.tiers.indexOf(n) * g.steps + (g.steps - Number(d || g.steps));
};
const scoreTier = (v: number, g: BoardGame) => {
  const i = Math.min(g.tiers.length - 1, Math.floor(v / g.steps));
  return i === g.tiers.length - 1 ? g.tiers[i] : `${g.tiers[i]} ${g.steps - Math.round(v - i * g.steps) || 1}`;
};
export const avgTier = (list: RosterMember[], g: BoardGame = OW_BOARD) =>
  list.length ? scoreTier(list.reduce((a, m) => a + tierScore(m[2], g), 0) / list.length, g) : "—";

/* ── 날짜 — 글은 지금부터 14일 뒤 경기까지 ── */
export const BOARD_MAX_DAYS = 14;
export const DOW = ["일", "월", "화", "수", "목", "금", "토"];
export const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromIso = (v: string) => {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const startOfToday = () => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
};
export const dayDiff = (v: string, today = startOfToday()) => Math.round((+fromIso(v) - +today) / 86400000);
export const shortDate = (v: string) => {
  const d = fromIso(v);
  return `${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}(${DOW[d.getDay()]})`;
};
export const relDay = (v: string) => {
  const n = dayDiff(v);
  return n === 0 ? "오늘" : n === 1 ? "내일" : n === 2 ? "모레" : `${n}일 뒤`;
};

/* ── 보는 사람 — 실서비스: 세션 + GET /api/clans/me (클랜장·운영진이면 clan) ── */
export interface BoardViewer {
  name: string;
  /** 클랜장·운영진이면 클랜 정보 */
  clan: { tag: string; name: string; league: string; rank: string; roster: RosterMember[] } | null;
  /** 선수 본인 프로필의 포지션별 티어 */
  tiers: Partial<Record<BoardPosition, string>>;
  bestTier: string;
  /** 글쓰기 · 신청을 못 하는 이유 — login: 로그인 전 · player: 구단 계정 · profile: 프로필 주 게임 없음
   *  game: 이 게임엔 클랜 팀도 없고 주 게임도 아님 (다른 게임 게시판은 구경만) */
  readOnly?: "login" | "player" | "profile" | "game";
}

export const mockBoardViewers: Record<"leader" | "player", BoardViewer> = {
  leader: {
    name: "barrier_kim",
    clan: {
      tag: "BSB", name: "Busan Barrier", league: "마스터", rank: "마스터 리그 3위",
      roster: [
        ["barrier_kim", "탱커", "그랜드마스터 3"], ["Jangsan", "탱커", "마스터 2"], ["Seagull_bs", "딜러", "마스터 1"],
        ["Rin", "딜러", "그랜드마스터 4"], ["Haewol", "힐러", "마스터 3"], ["Moa", "힐러", "마스터 4"], ["Kkomi", "탱커", "다이아몬드 1"],
      ],
    },
    tiers: {},
    bestTier: "그랜드마스터 3",
  },
  player: { name: "WinterBear", clan: null, tiers: { 탱커: "그랜드마스터 4", 딜러: "마스터 2", 힐러: "다이아몬드 1" }, bestTier: "그랜드마스터 4" },
};

const P = (
  id: string, kind: BoardKind, league: string, title: string, when: string, hoursLeft: number, meta: string,
  needs: BoardPosition[], body: string, author: string, tag: string, authorMeta: string, extra: Partial<BoardPost> = {}
): BoardPost => ({ id, kind, league, title, when, hoursLeft, meta, needs, body, author, tag, authorMeta, ...extra });

export const mockBoardPosts: BoardPost[] = [
  P("b1", "MERC_WANTED", "마스터", "오늘 21시 매치 힐러 한 명 구해요", "오늘 21:00", 2, "3판 2선승 · 매치 · 약 1시간 30분", ["힐러"],
    "메인 힐러가 갑자기 빠졌어요. 아나·키리코 가능하면 좋아요. 디코 음성 필수!", "Pusan Storm", "PSN", "마스터 리그 4위",
    { minTier: "마스터 3", roster: [["PS_Rein", "탱커", "마스터 1"], ["storm", "딜러", "마스터 2"], ["Kade", "딜러", "마스터 4"], ["juno", "힐러", "마스터 3"]] }),
  P("b2", "MATCH", "마스터", "오늘 밤 3판 2선승 매치 상대 구합니다", "오늘 22:00", 3, "3판 2선승 · 매치 · 레이팅 반영", [],
    "같은 마스터 리그 팀 환영해요. 방은 저희가 만들어요.", "Nova Esports", "NOVA", "마스터 리그 5위",
    { roster: [["Nova_Rein", "탱커", "마스터 2"], ["kite", "딜러", "그랜드마스터 5"], ["Sol", "딜러", "마스터 4"], ["heal_bot", "힐러", "마스터 1"], ["Mio", "힐러", "다이아몬드 1"]] }),
  P("b3", "MERC_OFFER", "그랜드마스터", "탱커 용병 가능해요 · 평일 저녁", "평일 19:00 ~ 24:00", 40, "라인하르트 / 윈스턴", ["탱커"],
    "클랜 없이 솔랭만 하는데 대회 감 잡고 싶어요. 콜 잘 따라갑니다.", "WinterBear", "", "선수 · 대전 경험 12전", { mercTier: ["탱커", "그랜드마스터 3"] }),
  P("b4", "MATCH", "다이아몬드", "주말 오후 5판 3선승 매치 상대 찾아요", "10.11(토) 15:00", 52, "5판 3선승 · 매치 · 레이팅 반영", [],
    "다이아 리그 상위권이에요. 같은 리그 팀 환영!", "Daegu Nights", "DGN", "다이아몬드 리그 2위",
    { roster: [["DG_Tank", "탱커", "다이아몬드 1"], ["Nightfall", "딜러", "마스터 5"], ["sora", "딜러", "다이아몬드 2"], ["Bap", "힐러", "다이아몬드 1"], ["yeon", "힐러", "다이아몬드 3"]] }),
  P("b5", "MERC_WANTED", "그랜드마스터", "내일 매치 딜러 2명 급구", "내일 21:00", 26, "5판 3선승 · 매치", ["딜러", "딜러"],
    "히트스캔 1, 프로젝타일 1 구해요. 그마 이상.", "Phantom X", "PHX", "그랜드마스터 리그 16위",
    { minTier: "그랜드마스터 5", roster: [["PhX_Tank", "탱커", "그랜드마스터 3"], ["Orbit", "힐러", "그랜드마스터 4"], ["Lux", "힐러", "마스터 1"]] }),
  P("b6", "MERC_OFFER", "마스터", "힐러 용병 · 오늘 밤 가능", "오늘 20:00 ~ 24:00", 4, "루시우 / 바티스트", ["힐러"],
    "부산 거주, 디코 상시 접속해 있어요.", "lumi_heal", "", "선수 · 대전 경험 없음", { mercTier: ["힐러", "마스터 2"] }),
];

/* ── 발로란트 목업 ── */
export const mockValBoardPosts: BoardPost[] = [
  P("v1", "MERC_WANTED", "초월자", "오늘 22시 단판 감시자 한 명 구해요", "오늘 22:00", 4, "단판 · 매치 · 어센트", ["감시자"],
    "킬조이·사이퍼 가능하면 좋아요. 콜은 한국어로 해요.", "Spike Rush", "SPK", "다이아몬드 리그 9위",
    { minTier: "초월자 3", roster: [["SPK_jett", "타격대", "초월자 2"], ["ray", "척후대", "초월자 1"], ["Omen_k", "전략가", "다이아몬드 1"], ["sage4u", "감시자", "초월자 3"]] }),
  P("v2", "MATCH", "다이아몬드", "주말 3판 2선승 매치 상대 구합니다", "10.11(토) 20:00", 50, "3판 2선승 · 매치 · 레이팅 반영", [],
    "맵 픽밴은 번갈아 가면서 해요. 방은 저희가 만들게요.", "Haven Busan", "HVN", "다이아몬드 리그 13위",
    { roster: [["HVN_A", "타격대", "다이아몬드 1"], ["sova_m", "척후대", "다이아몬드 2"], ["Kj", "감시자", "다이아몬드 1"], ["brim", "전략가", "다이아몬드 3"], ["yoru", "타격대", "플래티넘 1"]] }),
  P("v3", "MERC_OFFER", "불멸", "척후대 용병 · 평일 밤 가능", "평일 21:00 ~ 01:00", 30, "소바 / 페이드", ["척후대"],
    "정보 콜 꼼꼼하게 해요. 디코 음성 상시 가능.", "ghost_kr", "", "선수 · 대전 경험 4전", { mercTier: ["척후대", "불멸 3"] }),
  P("v4", "MERC_WANTED", "다이아몬드", "내일 매치 전략가 · 타격대 구해요", "내일 21:00", 27, "3판 2선승 · 매치", ["전략가", "타격대"],
    "오멘·브림 가능한 전략가, 제트·레이즈 타격대 찾아요.", "Radiant X", "RDX", "다이아몬드 리그 6위",
    { minTier: "다이아몬드 1", roster: [["RDX_one", "척후대", "초월자 3"], ["clutch", "감시자", "다이아몬드 2"], ["neon_b", "타격대", "다이아몬드 1"]] }),
];

export const mockValBoardViewers: Record<"leader" | "player", BoardViewer> = {
  leader: {
    name: "barrier_kim",
    clan: {
      tag: "BSB", name: "Busan Barrier", league: "다이아몬드", rank: "다이아몬드 리그 12위",
      roster: [["Seagull_bs", "척후대", "초월자 2"], ["Rin", "타격대", "불멸 3"], ["Haewol", "감시자", "다이아몬드 1"], ["Viper_kr", "감시자", "불멸 2"], ["jett_main", "타격대", "초월자 1"], ["Moa", "전략가", "다이아몬드 2"]],
    },
    tiers: {},
    bestTier: "불멸 3",
  },
  player: { name: "WinterBear", clan: null, tiers: { 타격대: "초월자 2", 척후대: "불멸 3", 감시자: "초월자 1", 전략가: "다이아몬드 1" }, bestTier: "불멸 3" },
};

/** 게임 하나의 게시판 — 설정 + 글 + 보는 사람 (클랜이면 그 게임 팀 명단) */
export interface BoardGameData {
  cfg: BoardGame;
  posts: BoardPost[];
  viewer: BoardViewer;
}

/* ── 서버 응답 → 화면 모양 ── */

const DOW2 = ["일", "월", "화", "수", "목", "금", "토"];
const p2 = (n: number) => String(n).padStart(2, "0");

const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** ISO → "오늘 21:00" · "내일 21:00" · "10.11(토) 15:00" (내 컴퓨터 시간대) · 영어 "Today 21:00" · "10.11 (Sat) 15:00" */
export function boardWhen(iso: string, now = new Date(), locale: "ko" | "en" = "ko"): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return iso;
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const n = Math.round((day(d) - day(now)) / 86400000);
  const hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  if (locale === "en") return n === 0 ? `Today ${hm}` : n === 1 ? `Tomorrow ${hm}` : `${p2(d.getMonth() + 1)}.${p2(d.getDate())} (${DOW_EN[d.getDay()]}) ${hm}`;
  return n === 0 ? `오늘 ${hm}` : n === 1 ? `내일 ${hm}` : `${p2(d.getMonth() + 1)}.${p2(d.getDate())}(${DOW2[d.getDay()]}) ${hm}`;
}

/** 목업 · 화면에서 만든 일시 글자("오늘 21:00" · "평일 19:00 ~ 24:00" · "10.11(토) 15:00") → 영어 */
export function boardWhenText(s: string): string {
  return s
    .replace(/^오늘 /, "Today ")
    .replace(/^내일 /, "Tomorrow ")
    .replace(/^모레 /, "In 2 days ")
    .replace(/^평일 /, "Weekdays ")
    .replace(/^주말 /, "Weekends ")
    .replace(/\(([일월화수목금토])\)/, (_, d: string) => ` (${DOW_EN[DOW2.indexOf(d)]})`);
}

/** 게시판 글 · 보는 사람 · 게임 칸 — 서버가 보내는 그대로의 모양 */
export interface ServerBoardPost {
  id: string;
  kind: BoardKind;
  game: string;
  server: string;
  league: string;
  title: string;
  startsAt: string;
  hoursLeft: number;
  format: string;
  needs: BoardPosition[];
  body: string;
  author: string;
  tag: string;
  rank?: number;
  warMatches?: number;
  roster?: RosterMember[];
  minTier?: string;
  mercTier?: string[];
  mine?: boolean;
  promo?: boolean;
  href?: string;
}
export interface ServerBoardViewer {
  name: string;
  clan: { tag: string; name: string; league: string; rank: number; roster: RosterMember[] } | null;
  tiers: Partial<Record<BoardPosition, string>>;
  bestTier: string;
}
export interface ServerBoardGameData {
  cfg: { game: string; server: string };
  posts: ServerBoardPost[];
  viewer: ServerBoardViewer;
}

const rankLabel = (league: string, rank: number) => (rank > 0 ? `${league} 리그 ${rank}위` : `${league} 리그 · 배치 중`);

export function toBoardPost(p: ServerBoardPost): BoardPost {
  const clanPost = !!p.tag;
  return {
    id: p.id,
    kind: p.kind,
    league: p.league,
    title: p.title,
    when: boardWhen(p.startsAt),
    startsAt: p.startsAt,
    hoursLeft: p.hoursLeft,
    meta: p.kind === "MERC_OFFER" ? p.format ?? "" : [p.format, p.kind === "MATCH" ? "매치 · 레이팅 반영" : "매치"].filter(Boolean).join(" · "),
    needs: p.needs ?? [],
    body: p.body || "—",
    author: p.author,
    tag: p.tag,
    authorMeta: clanPost ? rankLabel(p.league, p.rank ?? 0) : p.warMatches ? `선수 · 대전 경험 ${p.warMatches}전` : "선수 · 대전 경험 없음",
    roster: p.roster,
    minTier: p.minTier,
    mercTier: p.mercTier && p.mercTier.length === 2 ? [p.mercTier[0], p.mercTier[1]] : undefined,
    mine: p.mine,
    promo: p.promo,
    href: p.href,
  };
}

export function toBoardViewer(v: ServerBoardViewer): BoardViewer {
  return { ...v, clan: v.clan ? { ...v.clan, rank: rankLabel(v.clan.league, v.clan.rank) } : null };
}

/** 게임 코드별 칸 하나 — 서버 서버(KR 등)는 그대로 씀 */
export function toBoardGame(d: ServerBoardGameData): BoardGameData | null {
  const cfg = BOARD_CFG[d.cfg.game];
  if (!cfg) return null;
  return { cfg: { ...cfg, server: d.cfg.server }, posts: d.posts.map(toBoardPost), viewer: toBoardViewer(d.viewer) };
}

/** 로그인 전 · 구단 계정 · 주 게임 없는 선수 — 공개 목록을 게임별로 나눠 읽기 전용으로 (글이 없어도 3개 게임 모두) */
export function publicBoards(posts: ServerBoardPost[], readOnly: NonNullable<BoardViewer["readOnly"]>): BoardGameData[] {
  const viewer: BoardViewer = { name: "", clan: null, tiers: {}, bestTier: "", readOnly };
  return Object.keys(BOARD_CFG).map((c) => ({ cfg: BOARD_CFG[c], posts: posts.filter((p) => p.game === c).map(toBoardPost), viewer }));
}

/** 내 게임 게시판 뒤에, 나머지 게임은 공개 목록으로 읽기 전용 칸을 붙여요 */
export function withOtherBoards(mine: BoardGameData[], posts: ServerBoardPost[]): BoardGameData[] {
  const have = new Set(mine.map((g) => g.cfg.code));
  return [...mine, ...publicBoards(posts, "game").filter((g) => !have.has(g.cfg.code))];
}

/** POST /api/board · PATCH /api/board/{id} 요청 — startsAt 은 UTC ISO, minTier "상관없음" 은 빼고 보냄 */
export interface BoardForm {
  game: string;
  kind: BoardKind;
  title: string;
  needs: BoardPosition[];
  startsAt: string;
  format: string;
  body: string;
  roster?: RosterMember[];
  minTier?: string;
}
