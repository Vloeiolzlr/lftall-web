// 서비스 공지 — 데이터 형태 · 목업 · 발송 인원 계산
// 실서비스: GET /api/admin/notices · GET /api/admin/notices/reach?audience=
// start · end 는 한국 시각 "YYYY-MM-DDTHH:mm", sent · updated 는 ISO UTC (lftall-api #49)

export type NoticeKind = "MAINT" | "UPDATE" | "POLICY" | "EVENT";
export type NoticeStatus = "PUBLISHED" | "SCHEDULED" | "DRAFT" | "ENDED";
export type NoticeAudience = "ALL" | "PLAYER" | "ORG";

export interface AdminNotice {
  noticeId: string;
  kind: NoticeKind;
  title: string;
  body: string;
  /** 사이트 상단 띠 */
  pinned: boolean;
  /** "YYYY-MM-DDTHH:mm" — "" = 지금 */
  start: string;
  /** "" = 계속 */
  end: string;
  status: NoticeStatus;
  mail: boolean;
  dm: boolean;
  audience: NoticeAudience;
  /** 알림을 보낸(예약이면 보낼) 시각 (ISO UTC) — 있으면 다시 보낼 수 없음 */
  sent?: string;
  /** 마지막 저장 시각 (ISO UTC). 저장 전 새 공지는 "" */
  updated: string;
  isNew?: boolean;
}

export const NOTICE_KINDS: { value: NoticeKind; label: string; cls: string }[] = [
  { value: "MAINT", label: "점검", cls: "bg-danger-soft text-danger" },
  { value: "UPDATE", label: "업데이트", cls: "bg-accent-soft text-accent" },
  { value: "POLICY", label: "정책 변경", cls: "bg-surface-2 text-ink" },
  { value: "EVENT", label: "이벤트", cls: "bg-surface-2 text-ink" },
];
export const NOTICE_AUDIENCES: [NoticeAudience, string][] = [
  ["ALL", "전체 회원"],
  ["PLAYER", "선수"],
  ["ORG", "구단"],
];
export const NOTICE_STATE: Record<NoticeStatus, [string, string]> = {
  PUBLISHED: ["게시 중", "bg-accent-soft text-accent"],
  SCHEDULED: ["예약", "bg-surface-2 text-ink"],
  DRAFT: ["임시저장", "bg-transparent text-dim"],
  ENDED: ["종료", "bg-surface-2 text-dim"],
};
export const NOTICE_FIELDS: (keyof AdminNotice)[] = ["kind", "title", "body", "pinned", "start", "end", "mail", "dm", "audience"];

/** 받는 사람 수 (GET /api/admin/notices/reach). mail · dm = 그 채널로 받을 회원, ad = mail 중 광고성 정보 수신 동의자 */
export type Reach = { mail: number; dm: number; ad: number };
export const mockReach: Record<NoticeAudience, Reach> = {
  ALL: { mail: 3184, dm: 1920, ad: 1410 },
  PLAYER: { mail: 2902, dm: 1771, ad: 1302 },
  ORG: { mail: 282, dm: 149, ad: 108 },
};

export function sendCounts(n: AdminNotice, reach: Reach) {
  const ad = n.kind === "EVENT";
  return {
    mail: n.mail ? (ad ? reach.ad : reach.mail) : 0,
    dm: n.dm ? (ad ? Math.round((reach.dm * reach.ad) / reach.mail) : reach.dm) : 0,
  };
}

export const nowLocal = () => {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
/** "2026-10-05T10:00" → "2026.10.05 10:00" */
export const fmt = (v: string) => (v ? v.replace("T", " ").replaceAll("-", ".") : "");

const N = (
  noticeId: string, kind: NoticeKind, title: string, body: string, pinned: boolean, start: string, end: string,
  status: NoticeStatus, mail: boolean, dm: boolean, audience: NoticeAudience, sent: string | undefined, updated: string
): AdminNotice => ({ noticeId, kind, title, body, pinned, start, end, status, mail, dm, audience, sent, updated });

export const mockNotices: AdminNotice[] = [
  N("n1", "MAINT", "10월 8일(수) 새벽 2시~4시 서버 점검",
    "더 안정적인 서비스를 위해 서버 점검을 진행합니다.\n점검 시간 동안 로그인·지원·공고 등록을 할 수 없습니다.\n\n· 일시: 2026.10.08(수) 02:00 ~ 04:00\n· 영향: 사이트 전체",
    true, "2026-10-05T10:00", "2026-10-08T04:00", "PUBLISHED", true, true, "ALL", "2026-10-05T01:00:00Z", "2026-10-05T00:52:00Z"),
  N("n2", "UPDATE", "지원하기에 디스코드 DM 알림이 추가됐어요",
    "구단이 지원을 받으면 디스코드 DM으로 바로 알려 드립니다. 설정 → 알림에서 디스코드를 연결하세요.",
    false, "2026-10-01T09:00", "", "PUBLISHED", true, false, "ORG", "2026-10-01T00:00:00Z", "2026-09-30T23:40:00Z"),
  N("n3", "POLICY", "운영정책 개정 안내 (10월 15일 시행)",
    "외부 연락처 유도, 대리 랭크 광고에 대한 제재 기준이 강화됩니다.\n자세한 내용은 운영정책 페이지를 확인해 주세요.",
    false, "2026-10-08T09:00", "", "SCHEDULED", true, false, "ALL", undefined, "2026-10-04T08:20:00Z"),
  N("n4", "EVENT", "발로란트 아마추어 컵 참가 팀 모집", "", false, "", "", "DRAFT", false, false, "ALL", undefined, "2026-10-03T09:44:00Z"),
  N("n5", "MAINT", "9월 24일 긴급 점검 완료 안내",
    "9월 24일 오후 발생한 로그인 오류를 수정했습니다. 이용에 불편을 드려 죄송합니다.",
    false, "2026-09-24T15:00", "2026-09-27T00:00", "ENDED", false, false, "ALL", undefined, "2026-09-24T05:58:00Z"),
];
