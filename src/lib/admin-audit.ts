// 처리 기록 — 데이터 형태 · 종류 묶음 · 목업
// 실서비스: GET /api/admin/audit?range=&kind=&actor=&q= (최신순 최대 1000건) · SUPER 만

import { AuditTone } from "./admin";

export interface AuditEntry {
  id: string;
  /** ISO UTC — 화면에서 adminTime() 으로 표시 */
  at: string;
  actor: string; // "운영자 민지"
  action: string;
  tone: AuditTone;
  target: string;
  note: string;
  /** 가린 값 ("211.234.*.*") */
  ip: string;
  /** 바로가기 — /admin/{link} */
  link?: "verify" | "reports" | "members" | "postings" | "banners" | "notices" | "admins" | "managed" | "tournaments";
}

export type AuditRange = "TODAY" | "7" | "30" | "ALL";
export type AuditKind = "ALL" | "REVIEW" | "CONTENT" | "SANCTION" | "IRREVERSIBLE" | "SITE" | "ADMIN";

export const AUDIT_RANGES: [AuditRange, string][] = [
  ["TODAY", "오늘"],
  ["7", "7일"],
  ["30", "30일"],
  ["ALL", "전체"],
];

/** 서버가 한 번에 주는 최대 건수 — 이만큼 오면 기간을 좁혀 보라고 안내 */
export const AUDIT_LIMIT = 1000;

/** 처리 종류 묶음 — 서버는 기록의 종류(category)로 거르고, 함수는 목업에서만 씁니다 */
export const AUDIT_KINDS: [AuditKind, string, (e: AuditEntry) => boolean][] = [
  ["ALL", "전체", () => true],
  ["REVIEW", "인증 심사", (e) => e.action === "승인" || e.action === "반려"],
  ["CONTENT", "숨김 · 마감", (e) => /숨김|마감/.test(e.action)],
  ["SANCTION", "경고 · 정지", (e) => /경고|정지|해제/.test(e.action) && !/관리자/.test(e.action)],
  ["IRREVERSIBLE", "탈퇴 · 삭제", (e) => /탈퇴|삭제/.test(e.action) && !/배너/.test(e.action)],
  ["SITE", "배너 · 공지", (e) => /배너|공지/.test(e.action)],
  ["ADMIN", "관리자 계정", (e) => /관리자|등급/.test(e.action)],
];

export const AUDIT_LINK_LABEL: Record<NonNullable<AuditEntry["link"]>, string> = {
  verify: "구단 인증 심사에서 보기",
  reports: "신고 처리에서 보기",
  members: "회원 관리에서 보기",
  postings: "공고 관리에서 보기",
  banners: "배너 관리에서 보기",
  notices: "서비스 공지에서 보기",
  admins: "관리자 계정에서 보기",
  managed: "대신 올리기에서 보기",
  tournaments: "대회 관리에서 보기",
};

/** 목업 거르기용 — 오늘(보는 사람 날짜) 기준 며칠 전인지 */
export function daysAgo(at: string, today = new Date()) {
  const d = new Date(at);
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((+t0 - +d0) / 86400000);
}
export const inRange = (e: AuditEntry, r: AuditRange, today?: Date) => r === "ALL" || daysAgo(e.at, today) <= (r === "TODAY" ? 0 : Number(r));

// 목업 시각은 한국 시간 "YYYY-MM-DD HH:mm" 으로 적고 서버처럼 ISO 로 바꿔 둡니다
const E = (id: string, at: string, actor: string, action: string, tone: AuditTone, target: string, note: string, ip: string, link?: AuditEntry["link"]): AuditEntry => ({
  id, at: new Date(`${at.replace(" ", "T")}:00+09:00`).toISOString(), actor, action, tone, target, note, ip, link,
});

export const mockAudit: AuditEntry[] = [
  E("l1", "2026-10-05 14:22", "운영자 민지", "승인", "approve", "구단 인증 · Overclock Seoul", "사업자등록증 확인", "175.223.*.*", "verify"),
  E("l2", "2026-10-05 13:08", "운영자 민지", "숨김", "hide", "공고 · 주말 대회 팀 서브탱커 구합니다", "신고 3건 · 연락처 외부 유도", "175.223.*.*", "postings"),
  E("l3", "2026-10-05 11:40", "최고관리자 준호", "정지 7일", "suspend", "회원 · spam_ow", "반복 스팸 공고", "211.234.*.*", "members"),
  E("l4", "2026-10-04 18:15", "운영자 서연", "반려", "reject", "구단 인증 · Team Nightfall", "서류 식별 불가 — 재제출 요청", "59.10.*.*", "verify"),
  E("l5", "2026-10-04 16:02", "최고관리자 준호", "배너 교체", "banner", "홈 히어로 2번", "OWCS 시즌 3 키비주얼 · 10.20까지", "211.234.*.*", "banners"),
  E("l6", "2026-10-04 15:30", "운영자 민지", "공지 게시", "banner", "공지 · 지원하기에 디스코드 DM 알림이 추가됐어요", "이메일 282명", "175.223.*.*", "notices"),
  E("l7", "2026-10-04 11:00", "최고관리자 준호", "관리자 초대", "banner", "관리자 · 도윤", "doyun@lftall.gg", "211.234.*.*", "admins"),
  E("l8", "2026-10-03 18:44", "운영자 서연", "배너 등록", "banner", "홈 히어로 · 발로란트 아마추어 컵", "2026.10.10 → 2026.10.31", "59.10.*.*", "banners"),
  E("l9", "2026-10-03 16:21", "운영자 서연", "경고", "hide", "회원 · boost_master", "공고 본문에 외부 연락처 기재", "59.10.*.*", "members"),
  E("l10", "2026-10-02 23:30", "운영자 민지", "정지 3일", "suspend", "회원 · night_ow", "욕설·비하", "175.223.*.*", "members"),
  E("l11", "2026-10-02 11:12", "운영자 서연", "배너 수정", "banner", "홈 띠 배너 · 파트너 — 게이밍 기어", "노출 끔", "59.10.*.*", "banners"),
  E("l12", "2026-10-01 09:00", "운영자 민지", "승인", "approve", "구단 인증 · T1 Overwatch", "사업자등록증 · 리그 참가 확인서", "175.223.*.*", "verify"),
  E("l13", "2026-09-30 08:20", "최고관리자 준호", "탈퇴 처리", "suspend", "회원 · old_tank", "본인 요청 (문의 #1038)", "211.234.*.*", "members"),
  E("l14", "2026-09-29 10:11", "운영자 서연", "반려", "reject", "구단 인증 · Spark Gaming", "공식 활동 확인 불가 · 재제출 가능", "59.10.*.*", "verify"),
  E("l15", "2026-09-28 18:30", "운영자 서연", "정지 7일", "suspend", "회원 · Phoenix Rising", "허위 정보 — 연봉 조건 과장", "59.10.*.*", "members"),
  E("l16", "2026-09-24 15:00", "운영자 민지", "공지 게시", "banner", "공지 · 9월 24일 긴급 점검 완료 안내", "알림 없음", "175.223.*.*", "notices"),
  E("l17", "2026-09-12 13:40", "최고관리자 준호", "삭제", "suspend", "공고 · 불법 도박 사이트 홍보", "불법 광고 — 법무 검토 후 삭제", "211.234.*.*", "postings"),
  E("l18", "2026-09-01 10:00", "최고관리자 준호", "관리자 비활성화", "suspend", "관리자 · 지훈", "퇴사", "211.234.*.*", "admins"),
  E("l19", "2026-08-20 14:05", "운영자 지훈", "숨김", "hide", "공고 · 계정 대여 구합니다", "스팸·광고", "1.234.*.*", "postings"),
];
