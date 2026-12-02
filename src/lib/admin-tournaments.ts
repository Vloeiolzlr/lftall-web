// 관리자 대회 관리 — 타입 · 목업 (lftall-api #146, API.md ## 대회 관리)
import type { TournamentBadge, TournamentGame, TournamentStatus } from "./tournaments";

/** 목록 탭 — PENDING(오래된 순) · EDITED(승인 뒤 등록자가 고침) · APPROVED · REJECTED · HIDDEN */
export type AdminTournamentTab = "PENDING" | "EDITED" | "APPROVED" | "REJECTED" | "HIDDEN";
export const ADMIN_TOURNAMENT_TABS: [AdminTournamentTab, string][] = [
  ["PENDING", "승인 대기"],
  ["EDITED", "수정됨"],
  ["APPROVED", "공개"],
  ["REJECTED", "반려"],
  ["HIDDEN", "숨김"],
];

/** GET /api/admin/tournaments?status= 한 줄 (최대 200) */
export interface AdminTournament {
  id: string;
  badge: TournamentBadge;
  title: string;
  game: TournamentGame;
  gameName?: string;
  hostName: string;
  sourceUrl: string;
  signupUrl?: string;
  signupEndsAt: string;
  startsAt?: string;
  endsAt?: string;
  prize?: string;
  conditions?: string;
  body?: string;
  posterUrl?: string;
  /** 이미지 0~3장 순서대로 (#148) */
  images?: string[];
  status: TournamentStatus;
  rejectReason?: string;
  /** 승인 뒤 등록자가 고친 시각 — 있으면 「수정됨」(승인 = 수정 확인) */
  editedAt?: string;
  hidden: boolean;
  hiddenReason?: string;
  closed: boolean;
  canceled: boolean;
  /** 등록자 — role 은 지금 역할 (PLAYER · ORG · HOST · ADMIN) */
  poster: { userId: string; name: string; role: string };
  createdAt: string;
  updatedAt: string;
}

/** 사유 최대 글자 수 (반려 · 숨김 · 삭제, 서버 500자) */
export const TOURNAMENT_REASON_MAX = 500;

/** 서버 에러 코드 → 문구. 상태가 이미 바뀐 경우는 목록을 다시 읽어요 */
export const ADMIN_TOURNAMENT_ERRORS: Record<string, string> = {
  ALREADY_APPROVED: "이미 승인된 글이에요. 목록을 다시 불러왔어요.",
  NOT_PENDING: "승인 대기 중인 글만 반려할 수 있어요. 목록을 다시 불러왔어요.",
  ALREADY_HIDDEN: "이미 숨긴 글이에요. 목록을 다시 불러왔어요.",
  NOT_HIDDEN: "숨긴 글이 아니에요. 목록을 다시 불러왔어요.",
  SUPER_ONLY: "삭제는 최고관리자만 할 수 있어요.",
  NOT_FOUND: "글을 찾을 수 없어요. 목록을 다시 불러왔어요.",
};

export const ROLE_NAME: Record<string, string> = { PLAYER: "선수", ORG: "구단", HOST: "주최자", ADMIN: "관리자" };

/** 이 글이 어느 탭에 들어가는지 (목업 거르기 · 처리 뒤 화면 고치기) */
export function tabOf(t: AdminTournament): AdminTournamentTab {
  if (t.hidden) return "HIDDEN";
  if (t.status === "PENDING") return "PENDING";
  if (t.status === "REJECTED") return "REJECTED";
  return t.editedAt ? "EDITED" : "APPROVED";
}

const DAY = 86_400_000;
const iso = (days: number) => new Date(Date.now() + days * DAY).toISOString();

export const mockAdminTournaments: AdminTournament[] = [
  {
    id: "t5", badge: "HOST", title: "신년 오버워치 2 스크림 데이", game: "OW2", hostName: "Weekly Cup",
    sourceUrl: "https://example.com/new-year-scrim", signupUrl: "https://forms.gle/example5", signupEndsAt: iso(20), startsAt: iso(25),
    prize: "기념품", body: "<p>새해 첫 스크림 데이예요.</p>", status: "PENDING", hidden: false, closed: false, canceled: false,
    poster: { userId: "u-host1", name: "Weekly Cup", role: "HOST" }, createdAt: iso(-0.2), updatedAt: iso(-0.2),
  },
  {
    id: "t7", badge: "REPORT", title: "발로란트 커뮤니티 컵", game: "VAL", hostName: "발로 커뮤니티",
    sourceUrl: "https://example.com/val-community", signupEndsAt: iso(9), status: "PENDING", hidden: false, closed: false, canceled: false,
    poster: { userId: "u-p2", name: "Haewol", role: "PLAYER" }, createdAt: iso(-1), updatedAt: iso(-1),
  },
  {
    id: "t1", badge: "HOST", title: "윈터 오버워치 2 아마추어 컵", game: "OW2", hostName: "Weekly Cup",
    sourceUrl: "https://example.com/winter-cup", signupUrl: "https://forms.gle/example1", signupEndsAt: iso(5), startsAt: iso(9), endsAt: iso(10),
    prize: "총상금 100만 원", conditions: "다이아몬드 이하 5인 팀", status: "APPROVED", editedAt: iso(-0.1), hidden: false, closed: false, canceled: false,
    poster: { userId: "u-host1", name: "Weekly Cup", role: "HOST" }, createdAt: iso(-2), updatedAt: iso(-0.1),
  },
  {
    id: "t2", badge: "REPORT", title: "발로란트 대학 리그 시즌 3", game: "VAL", hostName: "대학 e스포츠 연합",
    sourceUrl: "https://example.com/univ-val", signupEndsAt: iso(12), status: "APPROVED", hidden: false, closed: false, canceled: false,
    poster: { userId: "u-p3", name: "Cheon", role: "PLAYER" }, createdAt: iso(-1), updatedAt: iso(-1),
  },
  {
    id: "t6", badge: "HOST", title: "연말 발로란트 이벤트전", game: "VAL", hostName: "Weekly Cup",
    sourceUrl: "https://example.com/broken", signupEndsAt: iso(7), status: "REJECTED", rejectReason: "원문 링크가 열리지 않아요. 공식 공지 주소로 고쳐 주세요.",
    hidden: false, closed: false, canceled: false, poster: { userId: "u-host1", name: "Weekly Cup", role: "HOST" }, createdAt: iso(-1), updatedAt: iso(-1),
  },
  {
    id: "t8", badge: "REPORT", title: "수상한 상금 대회", game: "ETC", gameName: "배틀그라운드", hostName: "알 수 없음",
    sourceUrl: "https://example.com/spam", signupEndsAt: iso(3), status: "APPROVED", hidden: true, hiddenReason: "참가비를 따로 받는 광고",
    closed: false, canceled: false, poster: { userId: "u-p9", name: "spam_ow", role: "PLAYER" }, createdAt: iso(-3), updatedAt: iso(-3),
  },
];
