// 관리자 알림 발송 기록 — 데이터 형태 · 목업 (lftall-api #179)
// 실서비스: GET /api/admin/notification-logs?q=&kind=&channel=&result= (최근 90일)
//          GET /api/admin/members/{memberId}/notification-logs · GET /api/admin/applications/{applicationId}/notification-logs
// 사이트 알림 한 건 = 한 줄, 그 알림의 DM · 이메일 결과를 함께. 최근 알림순 최대 200건. 시각은 ISO UTC → adminTime()
// 열람은 처리 기록에 안 남아요. 다시 보내기 없음 (서버가 1분 · 5분 · 30분 뒤 자동으로 다시 시도)

export type NotificationKind = "APPLY" | "RESULT" | "WAR" | "POSTING" | "NOTICE" | "REPORT";
export type DeliveryChannel = "DM" | "EMAIL";
/** PENDING = 보내는 중(다시 시도 대기 포함) · SENT = 보냄 · FAILED = 실패 · SKIPPED = 안 보냄 */
export type DeliveryStatus = "PENDING" | "SENT" | "FAILED" | "SKIPPED";
/** 안 보낸 이유 (SKIPPED 일 때만) */
export type DeliverySkipReason = "SWITCH_OFF" | "NO_DISCORD" | "INACTIVE" | "NO_EMAIL";

/** DM 또는 이메일 한 채널의 결과 */
export interface AdminDelivery {
  status: DeliveryStatus;
  reason?: DeliverySkipReason;
  /** 실패 원문 (FAILED, 또는 다시 시도 대기 중인 PENDING) */
  error?: string;
  /** 시도 횟수 (안 보냄 = 0) */
  attempts: number;
  /** 보낸 시각 (ISO UTC) */
  sentAt?: string;
  /** 이메일 받는 곳 (이메일만) */
  to?: string;
}

/** 받은 회원 — memberId 는 회원 관리의 memberId, name = 구단 이름 · 선수 닉네임 · 표시 이름 */
export interface LogMember {
  memberId: string;
  role: string;
  name?: string;
  email?: string;
}

/** 한 줄 — dm · email 이 없으면 그 채널 대상이 아닌 알림 (그 역할에 스위치가 없는 종류 등) */
export interface AdminNotificationLog {
  notificationId: string;
  /** 알림 시각 (ISO UTC) */
  at: string;
  member: LogMember;
  kind: NotificationKind;
  title: string;
  /** 사이트 안 경로 */
  href: string;
  /** 사이트에서 읽음 */
  read: boolean;
  dm?: AdminDelivery;
  email?: AdminDelivery;
}

export interface AdminNotificationLogFilter {
  q?: string;
  kind?: NotificationKind;
  channel?: DeliveryChannel;
  result?: DeliveryStatus;
}

/** 최대 건수 (서버와 같음) */
export const ADMIN_NOTIFICATION_LOG_LIMIT = 200;

export const NOTIFICATION_KIND_LABEL: Record<NotificationKind, string> = {
  APPLY: "신청", RESULT: "결과", WAR: "대전", POSTING: "공고 · 지원", NOTICE: "공지 · 운영", REPORT: "신고",
};
export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  PENDING: "보내는 중", SENT: "보냄", FAILED: "실패", SKIPPED: "안 보냄",
};
export const DELIVERY_REASON_LABEL: Record<DeliverySkipReason, string> = {
  SWITCH_OFF: "스위치 꺼짐", NO_DISCORD: "디스코드 미연결", INACTIVE: "정지 · 탈퇴 대기", NO_EMAIL: "이메일 없음",
};

/** "보냄" · "실패" · "안 보냄(스위치 꺼짐)" · "-"(대상 아님) */
export function deliveryText(d?: AdminDelivery): string {
  if (!d) return "-";
  if (d.status === "SKIPPED" && d.reason) return `안 보냄(${DELIVERY_REASON_LABEL[d.reason]})`;
  return DELIVERY_STATUS_LABEL[d.status];
}

const ORG = { memberId: "m7", role: "ORG", name: "T1 Overwatch", email: "ow@t1.gg" };
const ORG2 = { memberId: "m5", role: "ORG", name: "Phoenix Rising", email: "contact@phoenixrising.gg" };
const PLAYER = { memberId: "m2", role: "PLAYER", name: "Faker_real", email: "faker.real.kr@gmail.com" };

export const mockAdminNotificationLogs: AdminNotificationLog[] = [
  {
    notificationId: "nl1", at: "2026-10-04T03:10:00Z", member: ORG, kind: "POSTING",
    title: "「오버워치 2 대리 랭크 구합니다 (급구)」에 새 지원자가 있어요", href: "/me/org/postings/p90/applicants", read: false,
    dm: { status: "SENT", attempts: 1, sentAt: "2026-10-04T03:10:08Z" },
    email: { status: "SKIPPED", reason: "SWITCH_OFF", attempts: 0, to: "recruit@t1.gg" },
  },
  {
    notificationId: "nl2", at: "2026-10-03T12:00:00Z", member: ORG, kind: "POSTING",
    title: "「오버워치 2 대리 랭크 구합니다 (급구)」에 새 지원자가 있어요", href: "/me/org/postings/p90/applicants", read: true,
    dm: { status: "FAILED", attempts: 1, error: "Cannot send messages to this user (50007)" },
    email: { status: "SENT", attempts: 2, sentAt: "2026-10-03T12:01:10Z", to: "recruit@t1.gg" },
  },
  {
    notificationId: "nl3", at: "2026-10-01T08:30:00Z", member: ORG2, kind: "POSTING",
    title: "「연봉 1억 보장 발로란트 프로팀 모집」에 새 지원자가 있어요", href: "/me/org/postings/p91/applicants", read: true,
    dm: { status: "SKIPPED", reason: "NO_DISCORD", attempts: 0 },
    email: { status: "PENDING", attempts: 2, error: "SMTP 451 4.3.0 Temporary failure", to: "contact@phoenixrising.gg" },
  },
  {
    notificationId: "nl4", at: "2026-10-02T09:00:00Z", member: PLAYER, kind: "POSTING",
    title: "지원하신 「연봉 1억 보장 발로란트 프로팀 모집」 결과가 나왔어요 · 합격", href: "/me/applications", read: false,
    dm: { status: "SENT", attempts: 1, sentAt: "2026-10-02T09:00:05Z" },
    email: { status: "SKIPPED", reason: "SWITCH_OFF", attempts: 0, to: "faker.real.kr@gmail.com" },
  },
  {
    notificationId: "nl5", at: "2026-09-30T01:00:00Z", member: PLAYER, kind: "NOTICE",
    title: "[점검] 10월 1일 새벽 2시 ~ 3시 서비스 점검", href: "/notices", read: true,
    dm: { status: "SKIPPED", reason: "SWITCH_OFF", attempts: 0 },
    email: { status: "SKIPPED", reason: "SWITCH_OFF", attempts: 0, to: "faker.real.kr@gmail.com" },
  },
];

/** 목업: 지원서 → 구단에 간 알림 (지원 관리 목업 aa1 · aa2 · aa3) */
export const MOCK_APPLICATION_LOGS: Record<string, string[]> = { aa1: ["nl1"], aa2: ["nl2"], aa3: ["nl3"] };

export function filterMockNotificationLogs(f: AdminNotificationLogFilter): AdminNotificationLog[] {
  const q = f.q?.trim().toLowerCase();
  return mockAdminNotificationLogs.filter((l) => {
    if (q && ![l.member.name, l.member.email, l.title].some((v) => v?.toLowerCase().includes(q))) return false;
    if (f.kind && l.kind !== f.kind) return false;
    const pick = f.channel === "DM" ? [l.dm] : f.channel === "EMAIL" ? [l.email] : [l.dm, l.email];
    if (f.channel && !f.result && !pick[0]) return false;
    if (f.result && !pick.some((d) => d?.status === f.result)) return false;
    return true;
  });
}
