// 대회 게시판 — 타입 · 이름표 · 목업 (lftall-api #146, API.md ## 대회)
// 시간은 서버와 같이 UTC ISO 8601 → 화면에서 보는 사람 시간대로 바꿔 보여요
import type { GameTitle } from "./types";
import { SortKey, sortLocal } from "./list-sort";

/** 게임 코드 — ETC 면 gameName 에 게임 이름 (30자) */
export type TournamentGame = "OW2" | "VAL" | "LOL" | "ETC";
/** HOST = 주최자 계정이 올림 (공개 화면은 배지 없음, #159), REPORT = 그 밖의 회원 · 관리자 · 대회 공유 「회원 등록」 */
export type TournamentBadge = "HOST" | "REPORT";
export type TournamentStatus = "PENDING" | "APPROVED" | "REJECTED";

/** 목록 카드 — GET /api/tournaments */
export interface TournamentCard {
  id: string;
  badge: TournamentBadge;
  title: string;
  game: TournamentGame;
  gameName?: string;
  hostName: string;
  signupEndsAt: string;
  startsAt?: string;
  endsAt?: string;
  /** 목록 카드는 서식을 뺀 글, 상세 · 관리자는 편집기 HTML (#148) */
  prize?: string;
  /** 첫 장 = images[0] (옛 화면용) */
  posterUrl?: string;
  /** 이미지 0~3장, 순서대로 · 첫 장이 대표 (#148). 옛 서버면 없음 */
  images?: string[];
  /** 신청 마감이 지났거나 대회 취소 → 「마감」 */
  closed: boolean;
  canceled: boolean;
  createdAt: string;
}

/** 상세 — GET /api/tournaments/{id}. status · rejectReason · hidden 은 등록자 · 관리자에게만, mine 은 등록자만 */
export interface TournamentDetail extends TournamentCard {
  sourceUrl: string;
  /** 없으면 원문 링크로 보냄 */
  signupUrl?: string;
  /** 편집기 HTML (#148, 보이는 글자 300자) */
  conditions?: string;
  /** 리치 텍스트 HTML (5000자) */
  body?: string;
  updatedAt: string;
  status?: TournamentStatus;
  rejectReason?: string;
  hidden?: boolean;
  mine?: boolean;
  /** 주관 (50자) · 후원 (100자, 여럿이면 쉼표) — 없으면 빠짐 (lftall-api #165) */
  organizerName?: string;
  sponsorName?: string;
  /** 올린 사람 지금 이름 — 주최자 계정(HOST) 글만, 상세에서만 */
  posterName?: string;
}

/** 내가 올린 글 한 줄 — GET /api/tournaments/me */
export interface MyTournament {
  id: string;
  badge: TournamentBadge;
  title: string;
  game: TournamentGame;
  gameName?: string;
  signupEndsAt: string;
  status: TournamentStatus;
  rejectReason?: string;
  hidden: boolean;
  closed: boolean;
  canceled: boolean;
  createdAt: string;
}

/** 등록 POST · 수정 PATCH 본문 (수정도 전체를 보냄) */
export interface TournamentForm {
  title: string;
  game: TournamentGame;
  gameName?: string;
  hostName: string;
  /** 주관 · 후원 (선택, 빈 값이면 서버가 비움) (#165) */
  organizerName?: string;
  sponsorName?: string;
  sourceUrl: string;
  signupUrl?: string;
  signupEndsAt: string;
  startsAt?: string;
  endsAt?: string;
  prize?: string;
  conditions?: string;
  body?: string;
  /** 이미지 0~3장 순서대로 (TOURNAMENT_POSTER 로 올린 주소) */
  images: string[];
  /** 관리자가 「공유된 대회」로 글을 쓸 때만 — 그 공유는 「올림」이 되고 공유한 회원에게 알림 (#150) */
  tipId?: string;
}

/** 대회 공유 상태 — OPEN 확인 전 · USED 글로 올라감 · CLOSED 관리자가 닫음 (사유 있음) */
export type TipStatus = "OPEN" | "USED" | "CLOSED";

/** 대회 공유하기 — POST /api/tournaments/tips (원문 링크만, 게임 · 메모는 선택) */
export interface TipForm {
  sourceUrl: string;
  game?: TournamentGame;
  memo?: string;
}

/** 내가 공유한 대회 한 줄 — GET /api/tournaments/tips/me */
export interface MyTip {
  id: string;
  sourceUrl: string;
  game?: TournamentGame;
  memo?: string;
  status: TipStatus;
  /** 올라간 글 (USED, 글이 지워지면 없음) */
  tournamentId?: string;
  closeReason?: string;
  createdAt: string;
}

/** 목록 필터 */
export interface TournamentFilter {
  badge?: TournamentBadge;
  game?: TournamentGame;
  excludeClosed?: boolean;
  /** 정렬 (#129) — 없으면 기본 = 마감 임박순, latest = 최근 등록순, popular = 인기순. 어떤 정렬이든 모집 중 먼저 */
  sort?: SortKey;
  page?: number;
  size?: number;
}

/** 글자 수 (서버와 같음) */
export const TOURNAMENT_MAX = { title: 100, gameName: 30, hostName: 50, organizerName: 50, sponsorName: 100, url: 500, prize: 300, conditions: 300, body: 5000 } as const;
/** 이미지 장수 (#148) */
export const TOURNAMENT_IMAGES_MAX = 3;

/** 이미지 목록 — 옛 서버 응답은 posterUrl 한 장 */
export const imagesOf = (t: { images?: string[]; posterUrl?: string }): string[] => t.images ?? (t.posterUrl ? [t.posterUrl] : []);
/** 회원 1명이 24시간에 올릴 수 있는 글 수 (넘으면 429 TOO_MANY_TOURNAMENTS) */
export const TOURNAMENT_DAILY_MAX = 10;

export const TOURNAMENT_GAMES: TournamentGame[] = ["OW2", "VAL", "LOL", "ETC"];
export const GAME_OF: Record<Exclude<TournamentGame, "ETC">, GameTitle> = { OW2: "오버워치 2", VAL: "발로란트", LOL: "리그 오브 레전드" };
export const GAME_LABEL: Record<TournamentGame, string> = { ...GAME_OF, ETC: "기타" };
/** 공개 화면은 REPORT 만 배지로 보여요. HOST 이름은 관리자 화면용 (#159) */
export const BADGE_LABEL: Record<TournamentBadge, string> = { HOST: "주최자 글", REPORT: "회원 등록" };
export const TIP_STATUS_LABEL: Record<TipStatus, string> = { OPEN: "확인 중", USED: "올라감", CLOSED: "올리지 않음" };
/** 공유 메모 글자 수 · 24시간 공유 수 (서버와 같음) */
export const TIP_MEMO_MAX = 200;
export const TIP_DAILY_MAX = 10;
export const STATUS_LABEL: Record<TournamentStatus, string> = { PENDING: "승인 대기", APPROVED: "공개", REJECTED: "반려" };

/** 카드 · 상세에 보일 게임 이름 — 기타면 직접 쓴 이름 */
export const gameNameOf = (t: { game: TournamentGame; gameName?: string }) => (t.game === "ETC" ? t.gameName || "기타" : GAME_LABEL[t.game]);

/** 글 상태 한 줄 (내 글 · 상세 등록자 칸) — 숨김 > 상태 > 취소 · 마감 */
export function stateOf(t: { status?: TournamentStatus; hidden?: boolean; canceled: boolean; closed: boolean }): { label: string; tone: "accent" | "danger" | "dim" } {
  if (t.hidden) return { label: "비공개 처리됨", tone: "danger" };
  if (t.status === "REJECTED") return { label: "반려", tone: "danger" };
  if (t.status === "PENDING") return { label: "승인 대기", tone: "dim" };
  if (t.canceled) return { label: "대회 취소", tone: "dim" };
  if (t.closed) return { label: "마감", tone: "dim" };
  return { label: "공개 중", tone: "accent" };
}

/** 에러 코드 → 문구 */
export const TOURNAMENT_ERRORS: Record<string, string> = {
  TOO_MANY_TOURNAMENTS: `대회 글은 24시간에 ${TOURNAMENT_DAILY_MAX}개까지 올릴 수 있어요. 내일 다시 올려 주세요.`,
  NOT_FOUND: "대회 글을 찾을 수 없어요.",
  TOO_MANY_TIPS: `대회 공유는 24시간에 ${TIP_DAILY_MAX}건까지 할 수 있어요. 내일 다시 공유해 주세요.`,
  TIP_NOT_OPEN: "이미 처리한 대회 공유예요. 목록을 다시 불러왔어요.",
  DUPLICATE_SOURCE: "같은 원문 링크로 이미 공개된 대회 글이 있어요.",
};

// ─────────── 목업 ───────────

const DAY = 86_400_000;
const iso = (days: number) => new Date(Date.now() + days * DAY).toISOString();

export const mockTournamentDetails: TournamentDetail[] = [
  {
    id: "t1", badge: "HOST", title: "윈터 오버워치 2 아마추어 컵", game: "OW2", hostName: "Weekly Cup",
    organizerName: "겨울 e스포츠 운영단", sponsorName: "LFT 기어, 하나 PC방", posterName: "Weekly Cup",
    sourceUrl: "https://example.com/winter-cup", signupUrl: "https://forms.gle/example1",
    signupEndsAt: iso(5), startsAt: iso(9), endsAt: iso(10), prize: "<p><strong>총상금 100만 원</strong></p><ul><li>우승 60만 원</li><li>준우승 40만 원</li></ul>",
    conditions: "<p>다이아몬드 이하 5인 팀 · 예비 1명까지</p>", posterUrl: "/banners/hero-1.png", images: ["/banners/hero-1.png", "/banners/hero-2.png"], body: "<p>겨울 시즌 아마추어 팀을 위한 대회예요.</p><ul><li>예선 · 본선 모두 온라인</li><li>디스코드 서버에서 진행</li></ul>",
    closed: false, canceled: false, createdAt: iso(-2), updatedAt: iso(-2), status: "APPROVED", hidden: false, mine: true,
  },
  {
    id: "t2", badge: "REPORT", title: "발로란트 대학 리그 시즌 3", game: "VAL", hostName: "대학 e스포츠 연합",
    sourceUrl: "https://example.com/univ-val", signupEndsAt: iso(12), startsAt: iso(20), prize: "우승 트로피 · 기념품",
    conditions: "재학생 · 휴학생 팀", closed: false, canceled: false, createdAt: iso(-1), updatedAt: iso(-1),
  },
  {
    id: "t3", badge: "REPORT", title: "롤 지역 오픈 토너먼트", game: "LOL", hostName: "LoL 커뮤니티 모임",
    sourceUrl: "https://example.com/lol-open", signupUrl: "https://forms.gle/example3", signupEndsAt: iso(2),
    closed: false, canceled: false, createdAt: iso(-4), updatedAt: iso(-4),
  },
  {
    id: "t4", badge: "HOST", title: "배틀그라운드 듀오 챌린지", game: "ETC", gameName: "배틀그라운드", hostName: "Duo League",
    sourceUrl: "https://example.com/pubg-duo", signupEndsAt: iso(-3), startsAt: iso(-1), endsAt: iso(1), prize: "50만 원",
    closed: true, canceled: false, createdAt: iso(-10), updatedAt: iso(-10),
  },
];

export const toCard = (d: TournamentDetail): TournamentCard => ({
  id: d.id, badge: d.badge, title: d.title, game: d.game, gameName: d.gameName, hostName: d.hostName,
  signupEndsAt: d.signupEndsAt, startsAt: d.startsAt, endsAt: d.endsAt, prize: d.prize?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), posterUrl: d.posterUrl, images: d.images,
  closed: d.closed, canceled: d.canceled, createdAt: d.createdAt,
});

/** 목업 내 글 — 공개 1 · 대기 1 · 반려 1 */
export const mockMyTournaments: MyTournament[] = [
  { id: "t1", badge: "HOST", title: "윈터 오버워치 2 아마추어 컵", game: "OW2", signupEndsAt: iso(5), status: "APPROVED", hidden: false, closed: false, canceled: false, createdAt: iso(-2) },
  { id: "t5", badge: "HOST", title: "신년 오버워치 2 스크림 데이", game: "OW2", signupEndsAt: iso(20), status: "PENDING", hidden: false, closed: false, canceled: false, createdAt: iso(-0.2) },
  {
    id: "t6", badge: "HOST", title: "연말 발로란트 이벤트전", game: "VAL", signupEndsAt: iso(7), status: "REJECTED",
    rejectReason: "원문 링크가 열리지 않아요. 공식 공지 주소로 고쳐 주세요.", hidden: false, closed: false, canceled: false, createdAt: iso(-1),
  },
];

/** 목업 내가 공유한 대회 — 확인 중 1 · 올라감 1 · 올리지 않음 1 */
export const mockMyTips: MyTip[] = [
  { id: "tp1", sourceUrl: "https://example.com/ow-winter-open", game: "OW2", memo: "디스코드에서 봤어요", status: "OPEN", createdAt: iso(-0.1) },
  { id: "tp2", sourceUrl: "https://example.com/univ-val", game: "VAL", status: "USED", tournamentId: "t2", createdAt: iso(-2) },
  { id: "tp3", sourceUrl: "https://example.com/old-cup", status: "CLOSED", closeReason: "이미 끝난 대회예요.", createdAt: iso(-3) },
];

/** 목업 목록 — 서버와 같은 순서: 모집 중은 신청 마감 가까운 순, 마감은 뒤에서 최근 마감 순 */
export function mockTournamentList(f: TournamentFilter = {}): TournamentCard[] {
  const xs = mockTournamentDetails
    .filter((t) => (!f.badge || t.badge === f.badge) && (!f.game || t.game === f.game) && (!f.excludeClosed || !t.closed))
    .map(toCard);
  const open = xs.filter((t) => !t.closed).sort((a, b) => a.signupEndsAt.localeCompare(b.signupEndsAt));
  const closed = xs.filter((t) => t.closed).sort((a, b) => b.signupEndsAt.localeCompare(a.signupEndsAt));
  // 목업은 조회수가 없어서 인기순도 최근 등록순으로
  const by = (list: TournamentCard[]) => sortLocal(list, f.sort, (t) => t.createdAt, () => undefined);
  return [...by(open), ...by(closed)];
}
