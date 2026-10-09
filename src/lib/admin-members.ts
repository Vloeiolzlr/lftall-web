// 회원 관리 — 데이터 형태 · 목업 · 안내문 템플릿
// 실서비스: GET /api/admin/members?q=&role=&status=

export type MemberRole = "PLAYER" | "ORG";
export type MemberStatus = "ACTIVE" | "SUSPENDED" | "WITHDRAWING";
export type MemberFilter = "ALL" | MemberStatus | "EXPIRING";
export type SuspendLen = "3" | "7" | "30" | "PERM";
export type HistTone = "warn" | "suspend" | "release" | "neutral";

export interface MemberHistory {
  at: string;
  action: string;
  tone: HistTone;
  note: string;
  by: string;
}

export interface Member {
  memberId: string;
  name: string;
  role: MemberRole;
  email: string;
  status: MemberStatus;
  joinedAt: string;
  lastSeenAt: string;
  loginMethod: "구글" | "디스코드" | "이메일";
  discord: string; // "미연결" 이면 DM 불가
  verified?: boolean; // 구단
  postings: number;
  applies: number;
  reportsReceived: number;
  warns: number;
  /** 정지 중일 때 */
  suspend?: { days: SuspendLen; until?: string; reason: string; by: string; expiresToday?: boolean };
  /** 탈퇴 대기일 때 */
  withdrawRequestedAt?: string;
  history: MemberHistory[];
}

export const MEMBER_REASONS = ["연락처 외부 유도", "허위 정보", "사칭", "욕설·비하", "스팸·광고", "기타"];
export const SUSPEND_LENGTHS: [SuspendLen, string][] = [
  ["3", "3일"],
  ["7", "7일"],
  ["30", "30일"],
  ["PERM", "영구"],
];
/** 경고가 이 횟수에 닿으면 서버가 자동 7일 정지 */
export const WARN_LIMIT = 3;

export const isExpiring = (m: Member) => m.status === "SUSPENDED" && !!m.suspend?.expiresToday;
export const matchFilter = (m: Member, f: MemberFilter) => (f === "ALL" ? true : f === "EXPIRING" ? isExpiring(m) : m.status === f);

export function addDays(n: number, from = new Date(2026, 9, 5)) {
  const d = new Date(from);
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

export function memberMessage(kind: "warn" | "suspend", name: string, reason: string | null, days: SuspendLen) {
  const why = reason ?? "사유";
  if (kind === "warn")
    return `안녕하세요, LFTALL 운영팀입니다.\n${name}님의 활동 중 운영정책 위반(${why})이 확인되어 경고 1회가 기록되었습니다.\n경고가 ${WARN_LIMIT}회 쌓이면 7일간 이용이 제한됩니다.`;
  const len = days === "PERM" ? "영구" : `${days}일간`;
  const until = days === "PERM" ? "" : `\n정지는 ${addDays(Number(days))} 자정에 자동으로 해제됩니다.`;
  return `안녕하세요, LFTALL 운영팀입니다.\n운영정책 위반(${why})으로 ${name}님의 계정이 ${len} 정지되었습니다.${until}\n\n이의가 있으시면 운영팀 문의로 연락해 주세요.`;
}

const H = (at: string, action: string, tone: HistTone, note: string, by: string): MemberHistory => ({ at, action, tone, note, by });

export const mockMembers: Member[] = [
  {
    memberId: "m1", name: "boost_master", role: "PLAYER", email: "boost.ow@gmail.com", status: "ACTIVE", joinedAt: "2026.09.23", lastSeenAt: "10.05 14:40",
    loginMethod: "구글", discord: "boost#0001", postings: 4, applies: 0, reportsReceived: 3, warns: 1,
    history: [H("10.01 11:20", "경고", "warn", "공고 본문에 외부 연락처 기재", "운영자 서연")],
  },
  {
    memberId: "m2", name: "Faker_real", role: "PLAYER", email: "faker.real.kr@gmail.com", status: "ACTIVE", joinedAt: "2026.10.02", lastSeenAt: "10.05 10:02",
    loginMethod: "구글", discord: "미연결", postings: 0, applies: 2, reportsReceived: 2, warns: 0, history: [],
  },
  {
    memberId: "m3", name: "spam_ow", role: "PLAYER", email: "spam.ow@naver.com", status: "SUSPENDED", joinedAt: "2026.08.14", lastSeenAt: "10.05 11:38",
    loginMethod: "이메일", discord: "spam#4421", postings: 9, applies: 0, reportsReceived: 6, warns: 3,
    suspend: { days: "7", until: "2026.10.12", reason: "반복 스팸 공고", by: "최고관리자 준호" },
    history: [
      H("10.05 11:40", "정지 7일", "suspend", "반복 스팸 공고", "최고관리자 준호"),
      H("09.28 16:10", "경고", "warn", "스팸·광고", "운영자 민지"),
      H("09.20 09:44", "경고", "warn", "스팸·광고", "운영자 민지"),
      H("09.11 13:02", "경고", "warn", "연락처 외부 유도", "운영자 서연"),
    ],
  },
  {
    memberId: "m4", name: "night_ow", role: "PLAYER", email: "night.ow@gmail.com", status: "SUSPENDED", joinedAt: "2026.06.02", lastSeenAt: "10.02 23:10",
    loginMethod: "디스코드", discord: "night#1188", postings: 0, applies: 7, reportsReceived: 2, warns: 1,
    suspend: { days: "3", until: "2026.10.05", reason: "욕설·비하", by: "운영자 민지", expiresToday: true },
    history: [H("10.02 23:30", "정지 3일", "suspend", "욕설·비하", "운영자 민지"), H("09.15 21:05", "경고", "warn", "욕설·비하", "운영자 서연")],
  },
  {
    memberId: "m5", name: "Phoenix Rising", role: "ORG", email: "contact@phoenixrising.gg", status: "SUSPENDED", joinedAt: "2026.09.01", lastSeenAt: "09.28 18:12",
    loginMethod: "이메일", discord: "phoenix#7777", postings: 2, applies: 0, reportsReceived: 4, warns: 0,
    suspend: { days: "7", until: "2026.10.05", reason: "허위 정보", by: "운영자 서연", expiresToday: true },
    history: [H("09.28 18:30", "정지 7일", "suspend", "허위 정보 — 연봉 조건 과장", "운영자 서연")],
  },
  {
    memberId: "m6", name: "Haewol", role: "PLAYER", email: "haewol@lftall.gg", status: "ACTIVE", joinedAt: "2026.03.11", lastSeenAt: "10.05 15:01",
    loginMethod: "디스코드", discord: "haewol#0420", postings: 0, applies: 12, reportsReceived: 0, warns: 0, history: [],
  },
  {
    memberId: "m7", name: "T1 Overwatch", role: "ORG", email: "ow@t1.gg", status: "ACTIVE", joinedAt: "2026.02.20", lastSeenAt: "10.05 13:30",
    loginMethod: "구글", discord: "t1ow#0001", verified: true, postings: 6, applies: 0, reportsReceived: 0, warns: 0, history: [],
  },
  {
    memberId: "m8", name: "old_tank", role: "PLAYER", email: "oldtank@hanmail.net", status: "WITHDRAWING", joinedAt: "2025.12.03", lastSeenAt: "09.30 08:15",
    loginMethod: "이메일", discord: "미연결", postings: 0, applies: 3, reportsReceived: 0, warns: 0, withdrawRequestedAt: "2026.09.30",
    history: [H("09.30 08:20", "탈퇴 처리", "neutral", "본인 요청 (문의 #1038)", "최고관리자 준호")],
  },
];
