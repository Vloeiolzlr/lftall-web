// 공고 관리 — 데이터 형태 · 목업 · 안내문 템플릿
// 실서비스: GET /api/admin/postings?q=&level=&status=

export type AdminPostingStatus = "OPEN" | "CLOSED" | "HIDDEN";
export type PostingFilter = "ALL" | "OPEN" | "REPORTED" | "OVERDUE" | "CLOSED" | "HIDDEN";
export type PostingHistTone = "hide" | "close" | "release";

export interface PostingHistory {
  at: string;
  action: string;
  tone: PostingHistTone;
  note: string;
  by: string;
}

export interface AdminPosting {
  postingId: string;
  title: string;
  org: string;
  verified: boolean;
  level: "PRO" | "AMATEUR";
  game: string;
  position: string;
  region: string;
  status: AdminPostingStatus;
  /** 숨기기 전 상태 — 숨김 해제 시 되돌림 */
  prevStatus?: Exclude<AdminPostingStatus, "HIDDEN">;
  deadline?: string; // YYYY.MM.DD, 없으면 상시
  createdAt: string;
  /** 마감일이 지났는데 아직 모집 중 */
  overdue?: boolean;
  views: number;
  applies: number;
  /** 미처리 신고 */
  openReports: number;
  reportId?: string;
  reportReason?: string;
  hidden?: { at: string; by: string; reason: string };
  body: string;
  contact: string;
  history: PostingHistory[];
}

export const POSTING_REASONS = ["연락처 외부 유도", "허위 정보", "스팸·광고", "부적절한 내용", "중복 등록", "기타"];

export const matchPosting = (p: AdminPosting, f: PostingFilter) =>
  f === "ALL" ? true : f === "REPORTED" ? p.openReports > 0 : f === "OVERDUE" ? !!p.overdue && p.status === "OPEN" : p.status === f;

/** 미처리 신고 많은 순 → 최근 등록 순 */
export const postingOrder = (a: AdminPosting, b: AdminPosting) => b.openReports - a.openReports || b.createdAt.localeCompare(a.createdAt);

export function postingMessage(kind: "hide" | "close", title: string, reason: string | null) {
  return kind === "hide"
    ? `안녕하세요, LFTALL 운영팀입니다.\n등록하신 공고 「${title}」가 운영정책 위반(${reason ?? "사유"})으로 비공개 처리되었습니다.\n\n내용을 수정한 뒤 운영팀 문의로 재공개를 요청해 주세요.`
    : `안녕하세요, LFTALL 운영팀입니다.\n등록하신 공고 「${title}」가 마감 처리되어 더 이상 새 지원을 받지 않습니다.\n받은 지원은 구단 관리에서 그대로 확인하실 수 있습니다.`;
}

export const mockAdminPostings: AdminPosting[] = [
  {
    postingId: "p90", title: "오버워치 2 대리 랭크 구합니다 (급구)", org: "boost_master", verified: false, level: "AMATEUR", game: "오버워치 2", position: "전 포지션", region: "한국",
    status: "OPEN", createdAt: "2026.10.03", views: 412, applies: 3, openReports: 3, reportId: "r1", reportReason: "연락처 외부 유도 · 허위 정보",
    body: "실력 상관없이 티어 올려드립니다. 공고 지원 말고 아래 오픈채팅으로 바로 연락 주세요.\n선입금 시 할인 있습니다.", contact: "open.kakao.com/o/sXXXXXX", history: [],
  },
  {
    postingId: "p91", title: "연봉 1억 보장 발로란트 프로팀 모집", org: "Phoenix Rising", verified: false, level: "PRO", game: "발로란트", position: "타격대", region: "한국",
    status: "OPEN", deadline: "2026.10.17", createdAt: "2026.09.27", views: 1280, applies: 21, openReports: 1, reportId: "r3", reportReason: "허위 정보",
    body: "신생 프로팀입니다. 1군 연봉 1억 보장, 숙소 제공. 티어 무관 누구나 지원 가능합니다.", contact: "contact@phoenixrising.gg", history: [],
  },
  {
    postingId: "p1", title: "OWCS Korea 로스터 메인탱커 영입", org: "T1 Overwatch", verified: true, level: "PRO", game: "오버워치 2", position: "탱커", region: "한국",
    status: "OPEN", deadline: "2026.10.20", createdAt: "2026.09.28", views: 3412, applies: 48, openReports: 0,
    body: "OWCS Korea 2026 시즌 3 로스터 메인탱커를 모집합니다. 그랜드마스터 이상, 숙소 생활 가능자 우대.", contact: "LFTALL 지원하기", history: [],
  },
  {
    postingId: "p14", title: "아카데미 코치 (발로란트) 모집", org: "Gen.G Esports Academy", verified: true, level: "PRO", game: "발로란트", position: "코치", region: "한국",
    status: "OPEN", deadline: "2026.10.06", createdAt: "2026.09.20", views: 902, applies: 11, openReports: 0,
    body: "아카데미 선수단 전술·피드백 담당 코치를 모집합니다. 프로 선수·코칭 경력 2년 이상.", contact: "LFTALL 지원하기", history: [],
  },
  {
    postingId: "p40", title: "주말 대회 팀 리그 오브 레전드 정글 구합니다", org: "Spark Gaming", verified: false, level: "AMATEUR", game: "리그 오브 레전드", position: "정글", region: "한국",
    status: "OPEN", deadline: "2026.09.30", createdAt: "2026.09.12", overdue: true, views: 233, applies: 4, openReports: 0,
    body: "주말 아마추어 대회 함께할 정글러 구합니다. 다이아 이상.", contact: "LFTALL 지원하기", history: [],
  },
  {
    postingId: "p92", title: "주말 대회 팀 서브탱커 구합니다", org: "weekend_ow", verified: false, level: "AMATEUR", game: "오버워치 2", position: "탱커", region: "한국",
    status: "HIDDEN", prevStatus: "OPEN", createdAt: "2026.10.01", views: 188, applies: 2, openReports: 0,
    hidden: { at: "10.05 13:08", by: "운영자 민지", reason: "연락처 외부 유도" },
    body: "디스코드 서버 들어와서 연락 주세요 discord.gg/xxxx", contact: "discord.gg/xxxx",
    history: [{ at: "10.05 13:08", action: "숨김", tone: "hide", note: "신고 3건 · 연락처 외부 유도", by: "운영자 민지" }],
  },
  {
    postingId: "p7", title: "Overclock Seoul 서포터 트라이아웃", org: "Overclock Seoul", verified: true, level: "PRO", game: "오버워치 2", position: "힐러", region: "한국",
    status: "CLOSED", deadline: "2026.09.25", createdAt: "2026.09.01", views: 2104, applies: 37, openReports: 0,
    body: "서포터 트라이아웃을 진행합니다.", contact: "LFTALL 지원하기", history: [],
  },
];
