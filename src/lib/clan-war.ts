// 클랜대전 — 게임 팀별 리그 · 레이팅 · 매치 상태 · 목업
// 실서비스: GET /api/clan-wars/me → 클랜의 게임 팀마다 레이팅·대전·기록이 따로 옵니다
// 서버는 시각을 ISO, 전적을 { w, l } 로 보내고 화면 문구는 아래 toClanWar 가 만듭니다 (#25 결정)

/** 리그 = 게임 티어 이름. 배치는 출전 명단 평균 티어, 이후는 레이팅 구간으로 오르내립니다 */
export type Leagues = [string, number][];
export const OW_LEAGUES: Leagues = [
  ["골드", 0],
  ["플래티넘", 600],
  ["에메랄드", 800],
  ["다이아몬드", 1000],
  ["마스터", 1200],
  ["그랜드마스터", 1400],
  ["챔피언", 1600],
];
export const leagueIdx = (r: number, leagues: Leagues = OW_LEAGUES) => leagues.reduce((i, [, min], k) => (r >= min ? k : i), 0);
export const leagueName = (r: number, leagues: Leagues = OW_LEAGUES) => leagues[leagueIdx(r, leagues)][0];

/** 승격 도전 · 강등권이 열리는 최소 팀 수 (클랜 랭킹과 같은 값) */
export const PROMO_MIN_TEAMS = 10;

/** 같은 리그끼리만 대전 · 승강전은 두 리그 모두 10팀 이상일 때 아래 리그 1위 ↔ 위 리그 최하위 */
export function canFace(myIdx: number, myRank: number, mySize: number, oIdx: number, oRank: number, oSize: number) {
  if (myIdx === oIdx) return { ok: true, promo: false };
  const big = mySize >= PROMO_MIN_TEAMS && oSize >= PROMO_MIN_TEAMS;
  if (oIdx === myIdx + 1) return { ok: big && myRank === 1 && oRank === oSize, promo: true };
  if (oIdx === myIdx - 1) return { ok: big && myRank === mySize && oRank === 1, promo: true };
  return { ok: false, promo: false };
}

/** Elo K=32 · 승강전 1.5배 */
const K = 32;
const expect = (a: number, b: number) => 1 / (1 + Math.pow(10, (b - a) / 400));
export const ratingDeltas = (mine: number, opp: number, promo: boolean) => {
  const e = expect(mine, opp);
  const k = promo ? K * 1.5 : K;
  return { win: Math.round(k * (1 - e)), lose: -Math.round(k * e) };
};
export const fmtDelta = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "±0");

export type WarState = "INCOMING" | "OUTGOING" | "SCHEDULED" | "REPORT" | "CONFIRM" | "WAITING" | "DISPUTE" | "DONE";
export const WAR_STATE: Record<WarState, { label: string; cls: string; step: number }> = {
  INCOMING: { label: "받은 신청", cls: "bg-accent-fill text-accent-fill-ink", step: 1 },
  OUTGOING: { label: "답 기다리는 중", cls: "bg-surface-2 text-ink", step: 1 },
  SCHEDULED: { label: "예정", cls: "bg-accent-soft text-accent", step: 2 },
  REPORT: { label: "결과 입력", cls: "bg-accent-fill text-accent-fill-ink", step: 3 },
  CONFIRM: { label: "결과 확인", cls: "bg-accent-fill text-accent-fill-ink", step: 3 },
  WAITING: { label: "상대 입력 대기", cls: "bg-surface-2 text-ink", step: 3 },
  DISPUTE: { label: "운영팀 판정 중", cls: "bg-danger-soft text-danger", step: 4 },
  DONE: { label: "확정", cls: "bg-accent-soft text-accent", step: 5 },
};

/** 방식별 고를 수 있는 스코어 (우리 기준) */
export const SCORE_OPTIONS: Record<string, string[]> = {
  단판: ["1 : 0", "0 : 1"],
  "3판 2선승": ["2 : 0", "2 : 1", "1 : 2", "0 : 2"],
  "5판 3선승": ["3 : 0", "3 : 1", "3 : 2", "2 : 3", "1 : 3", "0 : 3"],
};

export interface ClanWarMatch {
  id: string;
  state: WarState;
  kind: "매치" | "시즌 리그";
  promo?: boolean;
  tag: string;
  opp: string;
  oppRating: number;
  /** 표시용 일시 "10.09(목) 21:00" */
  when: string;
  /** 경기 시각 (ISO) — 서버 연결일 때만 */
  at?: string;
  format: string;
  msg?: string;
  /** 우리 기준 스코어 "3 : 2" */
  ourReport?: string;
  /** 상대 기준 스코어 */
  theirReport?: string;
  lineup: string[] | null;
  /** 일정 변경 · 취소 요청 — 한 번에 하나. 24시간 안에 답이 없으면 원래 일정대로 */
  req?: { type: "RESCHEDULE" | "CANCEL"; by: "MINE" | "THEIRS"; when?: string; note?: string };
  /** 노쇼 신고로 분쟁이 된 경기 */
  noShow?: boolean;
  /** 노쇼 경기만 — 신고한 쪽 (MINE 우리가 신고 · THEIRS 우리가 신고당함) */
  noShowBy?: "MINE" | "THEIRS";
  /** 신고당한 팀의 소명 기한 (ISO) */
  explainUntil?: string;
  /** 신고당한 팀이 소명했는지 */
  explained?: boolean;
}

export const CANCEL_REASONS = ["인원 부족", "일정 겹침", "서버 · 기술 문제", "기타"];
/** 노쇼 몰수승 스코어 (우리 기준) */
export const forfeitScore = (format: string) => (format === "단판" ? "1 : 0" : format === "3판 2선승" ? "2 : 0" : "3 : 0");

export interface WarOpponent {
  tag: string;
  name: string;
  rating: number;
  rank: number;
  size: number;
  record: string;
  members: number;
  /** sent: 이미 신청 보냄 */
  block: "sent" | null;
}

export interface WarHistory {
  res: "W" | "L";
  tag: string;
  opp: string;
  kind: string;
  date: string;
  score: string;
  delta: number;
  judged: boolean;
}

/** 클랜의 게임 팀 하나 — 게임 규칙 + 그 팀의 레이팅·명단·대전 */
export interface WarTeam {
  game: string;
  logo: string;
  server: string;
  leagues: Leagues;
  /** 낮은 → 높은 티어 순서 (평균 티어 제한 계산) */
  tiers: string[];
  /** 포지션별 필요 인원. 역할 고정이 없는 게임은 { _ANY: 5 } */
  need: Record<string, number>;
  /** [방식, 보조 설명] */
  formats: [string, string][];
  /** 결과 단위 — 세트 · 맵 */
  unit: string;
  needNote: string;
  rating: number;
  rank: number;
  size: number;
  record: string;
  /** 배정된 리그 — null 이면 배치 중 (5경기를 치르면 출전 명단 평균 티어로 정해져요) */
  league: string | null;
  /** 배치 경기 치른 수 (0 ~ 5) */
  placementPlayed: number;
  /** [닉네임, 포지션, 티어] */
  roster: [string, string, string][];
  matches: ClanWarMatch[];
  opponents: WarOpponent[];
  history: WarHistory[];
}

export interface ClanWarData {
  clan: { tag: string; name: string };
  teams: WarTeam[];
}

const O = (tag: string, name: string, rating: number, rank: number, size: number, record: string, members: number, block: WarOpponent["block"] = null): WarOpponent => ({
  tag, name, rating, rank, size, record, members, block,
});

export const mockClanWar: ClanWarData = {
  clan: { tag: "BSB", name: "Busan Barrier" },
  teams: [
    {
      game: "오버워치 2", logo: "/games/ow2.png", server: "KR",
      leagues: OW_LEAGUES, tiers: ["골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챔피언"],
      need: { 탱커: 1, 딜러: 2, 힐러: 2 },
      formats: [["3판 2선승", "2세트 선승"], ["5판 3선승", "3세트 선승"]],
      unit: "세트", needNote: "탱커 1 · 딜러 2 · 힐러 2, 교체 선수는 2명까지예요.",
      rating: 1284, rank: 3, size: 24, record: "18승 7패", league: "마스터", placementPlayed: 5,
      roster: [
        ["barrier_kim", "탱커", "그랜드마스터"], ["Jangsan", "탱커", "마스터"], ["Kkomi", "탱커", "다이아몬드"],
        ["Seagull_bs", "딜러", "마스터"], ["Rin", "딜러", "그랜드마스터"], ["Gyeol", "딜러", "다이아몬드"], ["ToTo", "딜러", "다이아몬드"],
        ["Haewol", "힐러", "그랜드마스터"], ["Moa", "힐러", "마스터"], ["Daebyeon", "힐러", "다이아몬드"],
      ],
      matches: [
        { id: "w1", state: "INCOMING", kind: "매치", tag: "SLD", opp: "Seoul Lions", oppRating: 1312, when: "10.09(목) 21:00", format: "5판 3선승", msg: "목요일 21시 어떠세요? 방은 저희가 만들게요.", lineup: null },
        { id: "w2", state: "SCHEDULED", kind: "시즌 리그", tag: "MOON", opp: "Moonlight", oppRating: 1301, when: "10.11(토) 20:00", format: "5판 3선승", lineup: null, req: { type: "RESCHEDULE", by: "THEIRS", when: "10.12(일) 20:00", note: "토요일에 선수 한 명이 빠져서요" } },
        { id: "w3", state: "REPORT", kind: "매치", tag: "DGN", opp: "Daegu Nights", oppRating: 1188, when: "10.05(일) 21:00", format: "3판 2선승", lineup: ["barrier_kim", "Seagull_bs", "Rin", "Haewol", "Moa"] },
        { id: "w4", state: "CONFIRM", kind: "매치", tag: "NOVA", opp: "Nova Esports", oppRating: 1240, when: "10.04(토) 20:00", format: "5판 3선승", theirReport: "2 : 3", lineup: ["Jangsan", "Gyeol", "Rin", "Haewol", "Daebyeon"] },
        { id: "w5", state: "DISPUTE", kind: "매치", promo: true, tag: "OVC", opp: "Overclock Academy", oppRating: 1402, when: "10.02(목) 21:00", format: "5판 3선승", ourReport: "3 : 2", theirReport: "2 : 3", lineup: ["barrier_kim", "Seagull_bs", "ToTo", "Haewol", "Moa"] },
        { id: "w6", state: "OUTGOING", kind: "매치", tag: "PSN", opp: "Pusan Storm", oppRating: 1266, when: "10.12(일) 21:00 제안", format: "3판 2선승", msg: "부산 더비 한 판 하시죠!", lineup: null },
      ],
      opponents: [
        O("SLD", "Seoul Lions", 1312, 1, 24, "22승 10패", 27), O("MOON", "Moonlight", 1301, 2, 24, "20승 6패", 32),
        O("PSN", "Pusan Storm", 1266, 4, 24, "15승 9패", 18, "sent"), O("NOVA", "Nova Esports", 1240, 5, 24, "12승 8패", 14),
        O("ICN", "Incheon Wave", 1215, 9, 24, "10승 9패", 9),
        O("OVC", "Overclock Academy", 1402, 18, 18, "28승 5패", 21), O("HBR", "Hanbit Rise", 1420, 17, 18, "19승 7패", 16), O("PHX", "Phantom X", 1455, 16, 18, "24승 9패", 22),
        O("ZNT", "Zenith", 1530, 4, 18, "31승 6패", 25), O("CRW", "Crown Seoul", 1640, 2, 9, "40승 4패", 30),
        O("DGN", "Daegu Nights", 1188, 2, 40, "9승 11패", 12), O("UTD", "Ulsan Tide", 1150, 5, 40, "11승 10패", 10), O("GJW", "Gwangju Wolves", 1092, 21, 40, "4승 9패", 11),
      ],
      history: [
        { res: "W", tag: "MOON", opp: "Moonlight", kind: "매치", date: "2026.10.03", score: "3 : 1", delta: 18, judged: false },
        { res: "W", tag: "NOVA", opp: "Nova Esports", kind: "시즌 리그", date: "2026.09.28", score: "3 : 2", delta: 12, judged: false },
        { res: "L", tag: "OVC", opp: "Overclock Academy", kind: "매치", date: "2026.09.24", score: "1 : 3", delta: -9, judged: true },
        { res: "W", tag: "SLD", opp: "Seoul Lions", kind: "시즌 리그", date: "2026.09.21", score: "3 : 0", delta: 15, judged: false },
      ],
    },
    {
      game: "발로란트", logo: "/games/valorant.svg", server: "KR",
      leagues: [["골드", 0], ["플래티넘", 800], ["다이아몬드", 1000], ["초월자", 1200], ["불멸", 1400], ["레디언트", 1600]],
      tiers: ["골드", "플래티넘", "다이아몬드", "초월자", "불멸", "레디언트"],
      need: { _ANY: 5 },
      formats: [["단판", "맵 1개"], ["3판 2선승", "맵 3개"]],
      unit: "맵", needNote: "역할 상관없이 5명, 교체 선수는 2명까지예요. 역할(타격대·척후대·감시자·전략가)은 참고로만 보여요.",
      rating: 1012, rank: 0, size: 0, record: "1승 1패", league: null, placementPlayed: 2,
      roster: [
        ["Seagull_bs", "척후대", "초월자"], ["Rin", "타격대", "불멸"], ["Haewol", "감시자", "다이아몬드"],
        ["Viper_kr", "감시자", "불멸"], ["jett_main", "타격대", "초월자"], ["Moa", "전략가", "다이아몬드"],
      ],
      matches: [
        { id: "v1", state: "INCOMING", kind: "매치", tag: "SPK", opp: "Spike Rush", oppRating: 1040, when: "10.10(금) 22:00", format: "단판", msg: "어센트 단판 어떠세요?", lineup: null },
        { id: "v2", state: "DISPUTE", kind: "매치", tag: "RDX", opp: "Radiant X", oppRating: 1088, when: "10.08(수) 21:00", format: "단판", lineup: null,
          noShow: true, noShowBy: "THEIRS", explainUntil: new Date(Date.now() + 20 * 3600000).toISOString(), explained: false },
      ],
      opponents: [
        O("SPK", "Spike Rush", 1040, 9, 20, "6승 4패", 14), O("RDX", "Radiant X", 1088, 6, 20, "8승 3패", 18), O("HVN", "Haven Busan", 995, 13, 20, "3승 4패", 9),
        O("ACE", "Ace Clutch", 1150, 3, 20, "11승 2패", 21), O("BND", "Bind Squad", 1230, 18, 22, "9승 6패", 16),
      ],
      history: [
        { res: "W", tag: "HVN", opp: "Haven Busan", kind: "매치", date: "2026.10.02", score: "1 : 0", delta: 16, judged: false },
        { res: "L", tag: "RDX", opp: "Radiant X", kind: "매치", date: "2026.09.29", score: "1 : 2", delta: -12, judged: false },
      ],
    },
  ],
};

/* ── 서버 응답 → 화면 모양 ── */

export const PLACEMENT_GAMES = 5;
const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const p2 = (n: number) => String(n).padStart(2, "0");

/** ISO → "10.09(목) 21:00" (내 컴퓨터 시간대) */
export function warWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return iso;
  return `${p2(d.getMonth() + 1)}.${p2(d.getDate())}(${DOW[d.getDay()]}) ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
/** ISO → "2026.10.03" */
export function warDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return iso;
  return `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}`;
}
export const recordLabel = (r: { w: number; l: number }) => `${r.w}승 ${r.l}패`;

/** GET /api/clan-wars/me 그대로의 모양 */
export interface ServerWarMatch extends Omit<ClanWarMatch, "when" | "at" | "req"> {
  when: string;
  req?: { type: "RESCHEDULE" | "CANCEL"; by: "MINE" | "THEIRS"; when?: string; note?: string };
}
export interface ServerWarTeam extends Omit<WarTeam, "record" | "matches" | "opponents" | "history"> {
  record: { w: number; l: number };
  matches: ServerWarMatch[];
  opponents: unknown[];
  history: (Omit<WarHistory, "date"> & { date: string })[];
}
export interface ServerClanWarData {
  clan: { tag: string; name: string };
  teams: ServerWarTeam[];
}

export function toClanWar(s: ServerClanWarData): ClanWarData {
  return {
    clan: s.clan,
    teams: s.teams.map((t) => ({
      ...t,
      record: recordLabel(t.record),
      matches: t.matches.map((m) => ({
        ...m,
        when: warWhen(m.when),
        at: m.when,
        req: m.req ? { ...m.req, when: m.req.when ? warWhen(m.req.when) : undefined } : undefined,
      })),
      // 상대 찾기는 대전 게시판에서만 — 서버는 항상 빈 배열
      opponents: [],
      history: t.history.map((h) => ({ ...h, date: warDate(h.date) })),
    })),
  };
}
