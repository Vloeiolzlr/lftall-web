// 회원 관리 — 데이터 형태 · 목업 · 안내문 템플릿
import { adminTime } from "./admin";
import { ALERTS, mockSettings } from "./settings";
import type { OrgProfile, PlayerProfile } from "./types";
// 실서비스: GET /api/admin/members?q=&role=&status= (최근 가입순 최대 MEMBER_LIMIT 명)
// 시각은 모두 ISO UTC → 화면에서 adminTime() · ymd() 로 (lftall-api #45)

/** HOST = 대회 주최자 (lftall-api #142) */
export type MemberRole = "PLAYER" | "ORG" | "HOST";
/** 회원 종류 이름 */
export const ROLE_LABEL: Record<MemberRole, string> = { PLAYER: "선수", ORG: "구단", HOST: "주최자" };
/** 역할 변경 사유 최대 글자 수 (서버 200자, lftall-api #144) */
export const ROLE_REASON_MAX = 200;
export type MemberStatus = "ACTIVE" | "SUSPENDED" | "WITHDRAWING";
export type MemberFilter = "ALL" | MemberStatus | "EXPIRING";
export type SuspendLen = "3" | "7" | "30" | "PERM";
export type HistTone = "warn" | "suspend" | "release" | "neutral";

/** GET · PATCH /api/admin/members/{memberId}/profile (lftall-api #100) — 회원이 보는 모양 그대로. kind 에 맞는 쪽만 옵니다 */
export interface MemberProfile {
  /** 주최자는 프로필이 없어요 (서버 404) */
  kind: Exclude<MemberRole, "HOST">;
  player?: PlayerProfile;
  org?: OrgProfile;
  /** 관리자가 숨긴 구단이면 숨긴 시각 · 사유 (lftall-api #193). 숨기지 않았으면 안 와요 */
  orgHidden?: { hiddenAt: string; reason: string };
}

/** PATCH 본문 — reason 은 처리 기록 · 회원 알림에 남습니다. player = 선수 PATCH 와 같은 칸, org = 구단 수정 폼 값 */
export interface MemberProfileEdit {
  reason: string;
  player?: Record<string, unknown>;
  org?: object;
}

export interface MemberHistory {
  /** ISO UTC */
  at: string;
  action: string;
  tone: HistTone;
  note: string;
  by: string;
}

export interface Member {
  memberId: string;
  /** 공개 화면 id — 선수 /players/{id} · 구단 /orgs/{id} (lftall-api #92). 회원 id(memberId)와 다릅니다 */
  profileId?: string;
  name: string;
  role: MemberRole;
  email: string;
  status: MemberStatus;
  /** ISO UTC */
  joinedAt: string;
  /** ISO UTC (접속 기록이 없으면 가입 시각) */
  lastSeenAt: string;
  loginMethod: "구글" | "디스코드" | "이메일";
  discord: string; // "미연결" 이면 DM 불가
  verified?: boolean; // 구단
  postings: number;
  applies: number;
  reportsReceived: number;
  warns: number;
  /** 정지 중일 때. until = 해제 시각 (ISO UTC, 정지한 때 + days × 24시간), 영구면 없음. expiresToday = 오늘(한국 날짜) 안에 풀림 */
  suspend?: { days: SuspendLen; until?: string; reason: string; by: string; expiresToday?: boolean };
  /** 탈퇴 대기일 때 (ISO UTC) */
  withdrawRequestedAt?: string;
  history: MemberHistory[];
  /** 알림 설정 (lftall-api #106) — 역할별 기본값 + 회원이 바꾼 값. 목업에는 없어서 기본값으로 */
  alerts?: MemberAlert[];
}

/** 알림 스위치 하나 — alertId = 설정 화면 알림 id (APPLY · RESULT · WAR · POSTING · NOTICE · REPORT) */
export interface MemberAlert {
  alertId: string;
  email: boolean;
  dm: boolean;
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
/** 서버가 한 번에 주는 최대 인원 — 넘으면 검색으로 찾기 */
export const MEMBER_LIMIT = 200;

/** 회원 상세 "알림 설정" 줄 — 이름 · 순서는 설정 화면(ALERTS)과 같게 */
export function alertsOf(m: Member): { id: string; label: string; email: boolean; dm: boolean }[] {
  const saved = m.alerts ?? Object.entries(mockSettings(m.role).alerts).map(([alertId, p]) => ({ alertId, ...p }));
  return ALERTS[m.role].flatMap((d) => {
    const a = saved.find((x) => x.alertId === d.id);
    return a ? [{ id: d.id, label: d.label, email: a.email, dm: a.dm }] : [];
  });
}

export const isExpiring = (m: Member) => m.status === "SUSPENDED" && !!m.suspend?.expiresToday;
export const matchFilter = (m: Member, f: MemberFilter) => (f === "ALL" ? true : f === "EXPIRING" ? isExpiring(m) : m.status === f);

/** 지금부터 n일 뒤 (ISO UTC) — 서버와 같이 n × 24시간 */
export const suspendUntil = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

/** ISO → 보는 사람 시간대 날짜 "2026.10.05" */
export function ymd(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return iso;
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

export function memberMessage(kind: "warn" | "suspend", name: string, reason: string | null, days: SuspendLen) {
  const why = reason ?? "사유";
  if (kind === "warn")
    return `안녕하세요, LFTALL 운영팀입니다.\n${name}님의 활동 중 운영정책 위반(${why})이 확인되어 경고 1회가 기록되었습니다.\n경고가 ${WARN_LIMIT}회 쌓이면 7일간 이용이 제한됩니다.`;
  const len = days === "PERM" ? "영구" : `${days}일간`;
  const until = days === "PERM" ? "" : `\n정지는 ${days}일 뒤 (${adminTime(suspendUntil(Number(days)), true)}) 자동으로 해제됩니다.`;
  return `안녕하세요, LFTALL 운영팀입니다.\n운영정책 위반(${why})으로 ${name}님의 계정이 ${len} 정지되었습니다.${until}\n\n이의가 있으시면 운영팀 문의로 연락해 주세요.`;
}

const H = (at: string, action: string, tone: HistTone, note: string, by: string): MemberHistory => ({ at, action, tone, note, by });

export const mockMembers: Member[] = [
  {
    memberId: "m1", name: "boost_master", role: "PLAYER", email: "boost.ow@gmail.com", status: "ACTIVE", joinedAt: "2026-09-23T01:00:00Z", lastSeenAt: "2026-10-05T05:40:00Z",
    loginMethod: "구글", discord: "boost#0001", postings: 4, applies: 0, reportsReceived: 3, warns: 1,
    history: [H("2026-10-01T02:20:00Z", "경고", "warn", "공고 본문에 외부 연락처 기재", "운영자 서연")],
  },
  {
    memberId: "m2", name: "Faker_real", role: "PLAYER", email: "faker.real.kr@gmail.com", status: "ACTIVE", joinedAt: "2026-10-02T01:00:00Z", lastSeenAt: "2026-10-05T01:02:00Z",
    loginMethod: "구글", discord: "미연결", postings: 0, applies: 2, reportsReceived: 2, warns: 0, history: [],
  },
  {
    memberId: "m3", name: "spam_ow", role: "PLAYER", email: "spam.ow@naver.com", status: "SUSPENDED", joinedAt: "2026-08-14T01:00:00Z", lastSeenAt: "2026-10-05T02:38:00Z",
    loginMethod: "이메일", discord: "spam#4421", postings: 9, applies: 0, reportsReceived: 6, warns: 3,
    suspend: { days: "7", until: "2026-10-12T14:40:00Z", reason: "반복 스팸 공고", by: "최고관리자 준호" },
    history: [
      H("2026-10-05T02:40:00Z", "정지 7일", "suspend", "반복 스팸 공고", "최고관리자 준호"),
      H("2026-09-28T07:10:00Z", "경고", "warn", "스팸·광고", "운영자 민지"),
      H("2026-09-20T00:44:00Z", "경고", "warn", "스팸·광고", "운영자 민지"),
      H("2026-09-11T04:02:00Z", "경고", "warn", "연락처 외부 유도", "운영자 서연"),
    ],
  },
  {
    memberId: "m4", name: "night_ow", role: "PLAYER", email: "night.ow@gmail.com", status: "SUSPENDED", joinedAt: "2026-06-02T01:00:00Z", lastSeenAt: "2026-10-02T14:10:00Z",
    loginMethod: "디스코드", discord: "night#1188", postings: 0, applies: 7, reportsReceived: 2, warns: 1,
    suspend: { days: "3", until: "2026-10-05T14:40:00Z", reason: "욕설·비하", by: "운영자 민지", expiresToday: true },
    history: [H("2026-10-02T14:30:00Z", "정지 3일", "suspend", "욕설·비하", "운영자 민지"), H("2026-09-15T12:05:00Z", "경고", "warn", "욕설·비하", "운영자 서연")],
  },
  {
    memberId: "m5", name: "Phoenix Rising", role: "ORG", email: "contact@phoenixrising.gg", status: "SUSPENDED", joinedAt: "2026-09-01T01:00:00Z", lastSeenAt: "2026-09-28T09:12:00Z",
    loginMethod: "이메일", discord: "phoenix#7777", postings: 2, applies: 0, reportsReceived: 4, warns: 0,
    suspend: { days: "7", until: "2026-10-05T14:40:00Z", reason: "허위 정보", by: "운영자 서연", expiresToday: true },
    history: [H("2026-09-28T09:30:00Z", "정지 7일", "suspend", "허위 정보 — 연봉 조건 과장", "운영자 서연")],
  },
  {
    memberId: "m6", name: "Haewol", role: "PLAYER", email: "haewol@lftall.gg", status: "ACTIVE", joinedAt: "2026-03-11T01:00:00Z", lastSeenAt: "2026-10-05T06:01:00Z",
    loginMethod: "디스코드", discord: "haewol#0420", postings: 0, applies: 12, reportsReceived: 0, warns: 0, history: [],
  },
  {
    memberId: "m7", name: "T1 Overwatch", role: "ORG", email: "ow@t1.gg", status: "ACTIVE", joinedAt: "2026-02-20T01:00:00Z", lastSeenAt: "2026-10-05T04:30:00Z",
    loginMethod: "구글", discord: "t1ow#0001", verified: true, postings: 6, applies: 0, reportsReceived: 0, warns: 0, history: [],
  },
  {
    memberId: "m8", name: "old_tank", role: "PLAYER", email: "oldtank@hanmail.net", status: "WITHDRAWING", joinedAt: "2025-12-03T01:00:00Z", lastSeenAt: "2026-09-29T23:15:00Z",
    loginMethod: "이메일", discord: "미연결", postings: 0, applies: 3, reportsReceived: 0, warns: 0, withdrawRequestedAt: "2026-09-30T01:00:00Z",
    history: [H("2026-09-29T23:20:00Z", "탈퇴 처리", "neutral", "본인 요청 (문의 #1038)", "최고관리자 준호")],
  },
];
