// 신고 — 사용자 신고 사유 · 관리자 처리 형태 · 목업
// 실서비스: GET /api/admin/reports?status=OPEN|CLOSED (같은 대상 신고는 서버가 한 건으로 묶음)
// 미처리는 전부, 처리 완료는 최근 100건. 시각은 모두 ISO UTC → 화면에서 adminTime() 으로 (lftall-api #41)

export type ReportKind = "공고" | "프로필" | "구단" | "모집";
export type ReportStatus = "OPEN" | "CLOSED";
export type ReportAction = "HIDE" | "WARN" | "SUSPEND" | "DISMISS";
export type SuspendDays = "3" | "7" | "30" | "PERM";

/** 사용자 신고 창의 사유 — 종류별로 조금씩 다릅니다 */
export const REPORT_REASONS_BY_KIND: Record<ReportKind, string[]> = {
  공고: ["연락처 외부 유도", "허위 정보", "사칭 의심", "욕설·비하", "스팸·광고", "기타"],
  프로필: ["사칭 의심", "허위 경력", "연락처 외부 유도", "욕설·비하", "스팸·광고", "기타"],
  구단: ["구단 사칭", "허위 구단 정보", "실체 없는 구단", "연락처 외부 유도", "욕설·비하", "기타"],
  모집: ["허위 모집", "클랜 사칭", "연락처 외부 유도", "부적절한 이미지", "욕설·비하", "기타"],
};
/** @deprecated 종류별 목록(REPORT_REASONS_BY_KIND)을 쓰세요 */
export const REPORT_REASONS = REPORT_REASONS_BY_KIND.공고;
export const REPORT_KIND_LABEL: Record<ReportKind, string> = { 공고: "공고", 프로필: "프로필", 구단: "구단", 모집: "클랜원 모집 글" };

export interface ReportEntry {
  by: string;
  reason: string;
  /** ISO UTC */
  at: string;
  text?: string;
}

export interface ReportCase {
  reportId: string;
  kind: ReportKind;
  targetId: string;
  targetHref: string;
  urgent: boolean;
  status: ReportStatus;
  target: string;
  owner: string;
  ownerMeta: string;
  /** 첫 신고 시각 (ISO UTC) */
  firstAt: string;
  /** 신고 시점 사본 */
  snapshot: { tags: string[]; body: string };
  /** 서버 자동 감지 (외부 링크 · 선입금 · 비하 표현 …) */
  flagged: string[];
  reports: ReportEntry[];
  ownerStats: { k: string; v: string; danger?: boolean }[];
  action?: ReportAction;
  decidedBy?: string;
  /** ISO UTC */
  decidedAt?: string;
  decisionNote?: string;
}

export const REPORT_ACTIONS: { value: Exclude<ReportAction, "DISMISS">; label: string; desc: string }[] = [
  { value: "HIDE", label: "콘텐츠 숨김", desc: "공고·프로필을 비공개로 바꿉니다. 작성자는 수정 후 다시 공개를 요청할 수 있습니다." },
  { value: "WARN", label: "숨김 + 경고", desc: "숨기고 작성자에게 경고 1회를 남깁니다. 경고 3회면 자동으로 7일 정지됩니다." },
  { value: "SUSPEND", label: "숨김 + 회원 정지", desc: "숨기고 계정을 정지합니다. 정지 기간 동안 로그인·지원·공고 등록이 막힙니다." },
];
export const SUSPEND_OPTIONS: [SuspendDays, string][] = [
  ["3", "3일"],
  ["7", "7일"],
  ["30", "30일"],
  ["PERM", "영구"],
];
export const ACTION_LABEL: Record<ReportAction, string> = { HIDE: "숨김", WARN: "경고", SUSPEND: "정지", DISMISS: "기각" };

/** 긴급 → 신고 많은 순 → 오래된 순 */
export const reportOrder = (a: ReportCase, b: ReportCase) =>
  Number(b.urgent) - Number(a.urgent) || b.reports.length - a.reports.length || a.firstAt.localeCompare(b.firstAt);

export function ownerTemplate(kind: ReportKind, act: Exclude<ReportAction, "DISMISS">, days: SuspendDays) {
  const what = { 공고: "작성하신 공고가", 프로필: "회원님의 프로필이", 구단: "구단 정보가", 모집: "작성하신 클랜원 모집 글이" }[kind];
  const tail =
    act === "SUSPEND"
      ? `\n또한 운영정책에 따라 계정이 ${days === "PERM" ? "영구" : `${days}일간`} 정지됩니다.`
      : act === "WARN"
        ? "\n이번 조치로 경고 1회가 기록되었습니다. 경고가 3회 쌓이면 7일간 이용이 제한됩니다."
        : "";
  return `안녕하세요, LFTALL 운영팀입니다.\n${what} 신고 검토 결과 운영정책 위반으로 확인되어 비공개 처리되었습니다.${tail}\n\n내용을 수정해 다시 공개를 요청하시거나, 이의가 있으시면 운영팀 문의로 연락해 주세요.`;
}

const R = (by: string, reason: string, at: string, text?: string): ReportEntry => ({ by, reason, at, text });
const stats = (rows: [string, string, boolean?][]) => rows.map(([k, v, danger]) => ({ k, v, danger }));

export const mockReports: ReportCase[] = [
  {
    reportId: "r1", kind: "공고", targetId: "p90", targetHref: "/postings/p90", urgent: true, status: "OPEN",
    target: "오버워치 2 대리 랭크 구합니다 (급구)", owner: "boost_master", ownerMeta: "선수 회원 · 가입 12일", firstAt: "2026-10-05T03:40:00Z",
    snapshot: {
      tags: ["오버워치 2", "아마추어", "상시 모집"],
      body: "실력 상관없이 티어 올려드립니다. 공고 지원 말고 아래 오픈채팅으로 바로 연락 주세요.\n카톡 오픈채팅: open.kakao.com/o/sXXXXXX\n선입금 시 할인 있습니다.",
    },
    flagged: ["외부 링크 1", "선입금 언급"],
    reports: [
      R("Haewol", "연락처 외부 유도", "2026-10-05T03:40:00Z", "지원 기능 대신 오픈채팅으로 유도하고 선입금을 요구합니다."),
      R("ow_tank", "연락처 외부 유도", "2026-10-05T04:15:00Z", "대리 랭크 광고입니다."),
      R("mint", "허위 정보", "2026-10-05T05:02:00Z", "구인 공고가 아니라 대리 광고예요."),
    ],
    ownerStats: stats([["가입", "12일 전"], ["작성 공고", "4건"], ["이전 경고", "1회", true], ["이전 정지", "없음"]]),
  },
  {
    reportId: "r2", kind: "프로필", targetId: "pl-911", targetHref: "/players/pl-911", urgent: true, status: "OPEN",
    target: "Faker_real · 리그 오브 레전드", owner: "Faker_real", ownerMeta: "선수 회원 · 가입 3일", firstAt: "2026-10-05T00:20:00Z",
    snapshot: { tags: ["리그 오브 레전드", "미드", "프로"], body: "T1 미드 라이너입니다. 이적 문의는 디스코드로 주세요. 현 소속: T1 (2013~)" },
    flagged: ["유명 선수명 포함"],
    reports: [
      R("lol_fan", "사칭 의심", "2026-10-05T00:20:00Z", "실제 선수가 아닌 것 같습니다. 소속 이력이 사실과 다릅니다."),
      R("Raven", "사칭 의심", "2026-10-05T01:48:00Z", "사칭 계정입니다."),
    ],
    ownerStats: stats([["가입", "3일 전"], ["작성 공고", "0건"], ["이전 경고", "없음"], ["이전 정지", "없음"]]),
  },
  {
    reportId: "r3", kind: "공고", targetId: "p91", targetHref: "/postings/p91", urgent: false, status: "OPEN",
    target: "연봉 1억 보장 발로란트 프로팀 모집", owner: "Phoenix Rising", ownerMeta: "구단 회원 · 미인증", firstAt: "2026-10-04T09:30:00Z",
    snapshot: { tags: ["발로란트", "프로", "D-12"], body: "신생 프로팀입니다. 1군 연봉 1억 보장, 숙소 제공. 티어 무관 누구나 지원 가능합니다." },
    flagged: [],
    reports: [R("valo_kim", "허위 정보", "2026-10-04T09:30:00Z", "티어 무관에 연봉 1억은 현실적이지 않아 보여요.")],
    ownerStats: stats([["가입", "1개월 전"], ["작성 공고", "2건"], ["이전 경고", "없음"], ["이전 정지", "없음"]]),
  },
  {
    reportId: "r4", kind: "프로필", targetId: "pl-412", targetHref: "/players/pl-412", urgent: false, status: "OPEN",
    target: "toxic_dps · 오버워치 2", owner: "toxic_dps", ownerMeta: "선수 회원 · 가입 5개월", firstAt: "2026-10-03T13:10:00Z",
    snapshot: { tags: ["오버워치 2", "딜러", "아마추어"], body: "실력 없는 팀은 연락하지 마세요. 시간 낭비입니다. 브론즈 같은 놈들 많던데 걸러냅니다." },
    flagged: ["비하 표현 1"],
    reports: [R("Lumi", "욕설·비하", "2026-10-03T13:10:00Z", "소개글에 다른 유저를 비하하는 표현이 있습니다.")],
    ownerStats: stats([["가입", "5개월 전"], ["작성 공고", "0건"], ["이전 경고", "없음"], ["이전 정지", "없음"]]),
  },
  {
    reportId: "r6", kind: "구단", targetId: "o13", targetHref: "/orgs/o13", urgent: false, status: "OPEN",
    target: "T1 Esports Academy", owner: "t1_academy_kr", ownerMeta: "구단 회원 · 미인증 · 가입 6일", firstAt: "2026-10-04T23:12:00Z",
    snapshot: { tags: ["리그 오브 레전드", "프로", "서울"], body: "T1 공식 아카데미입니다. 입단 테스트 참가비 5만 원 입금 후 디스코드로 연락 주세요." },
    flagged: ["유명 구단명 포함", "입금 요구"],
    reports: [
      R("lol_fan", "구단 사칭", "2026-10-04T23:12:00Z", "T1 공식 채널에 이런 아카데미 공지가 없습니다."),
      R("mid_main", "구단 사칭", "2026-10-05T00:40:00Z", "참가비를 받는 건 사기 같아요."),
    ],
    ownerStats: stats([["가입", "6일 전"], ["작성 공고", "1건"], ["이전 경고", "없음"], ["이전 정지", "없음"]]),
  },
  {
    reportId: "r7", kind: "모집", targetId: "rc10", targetHref: "/clans/recruit/rc10", urgent: false, status: "OPEN",
    target: "프로 연습생 클랜원 모집 · 월 회비 3만 원", owner: "[PRX] Pro Rookies", ownerMeta: "클랜 · 인증 · 클랜장 rookie_boss", firstAt: "2026-10-06T12:15:00Z",
    snapshot: { tags: ["오버워치 2", "클랜원 모집", "상시"], body: "프로 데뷔 보장 클랜! 월 회비 3만 원 입금하면 코칭 · 스크림 제공. 입금 후 디스코드로 연락 주세요." },
    flagged: ["입금 요구", "프로 데뷔 보장"],
    reports: [
      R("tank_lee", "허위 모집", "2026-10-06T12:15:00Z", "회비를 받는 클랜원 모집은 처음 봐요. 사기 같습니다."),
      R("heal_kim", "연락처 외부 유도", "2026-10-06T23:40:00Z", "가입 신청 말고 디스코드로 입금 확인부터 하래요."),
    ],
    ownerStats: stats([["클랜 창단", "1개월 전"], ["모집 글", "3건"], ["이전 경고", "1회", true], ["이전 정지", "없음"]]),
  },
  {
    reportId: "r5", kind: "공고", targetId: "p92", targetHref: "/postings/p92", urgent: false, status: "CLOSED", action: "HIDE",
    target: "주말 대회 팀 서브탱커 구합니다", owner: "weekend_ow", ownerMeta: "선수 회원", firstAt: "2026-10-05T01:02:00Z",
    snapshot: { tags: ["오버워치 2", "아마추어"], body: "디스코드 서버 들어와서 연락 주세요 discord.gg/xxxx" },
    flagged: ["외부 링크 1"],
    reports: [R("a1", "연락처 외부 유도", "2026-10-05T01:02:00Z"), R("b2", "연락처 외부 유도", "2026-10-05T02:30:00Z"), R("c3", "연락처 외부 유도", "2026-10-05T03:11:00Z")],
    ownerStats: stats([["가입", "2개월 전"], ["작성 공고", "3건"], ["이전 경고", "없음"], ["이전 정지", "없음"]]),
    decidedBy: "운영자 민지", decidedAt: "2026-10-05T04:08:00Z", decisionNote: "연락처 외부 유도",
  },
];
