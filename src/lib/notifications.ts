// 알림 — 사이트 알림 목록 (디스코드 DM · 이메일과 같은 문구)
// 실서비스: GET /api/notifications?cursor= · POST /api/notifications/{id}/read · POST /api/notifications/read-all
// 사이트 알림은 항상 남고, DM · 이메일은 설정의 종류별 스위치를 따라요. 90일 보관.

export type NotificationKind = "APPLY" | "RESULT" | "WAR" | "POSTING" | "NOTICE" | "REPORT";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  /** ISO 시각 */
  at: string;
  title: string;
  body?: string;
  /** 누르면 가는 곳 */
  href: string;
  cta: string;
  /** 디스코드 DM 으로도 보냈는지 */
  dm: boolean;
  unread: boolean;
}

/** 종류 — label · tile 은 한국어 (영어 화면은 messages notifications.kind.* · tile.*) */
export const NOTIFICATION_KIND: Record<NotificationKind, { label: string; tile: string; cls: string }> = {
  APPLY: { label: "받은 신청", tile: "신청", cls: "bg-accent-fill text-accent-fill-ink" },
  RESULT: { label: "신청 결과", tile: "결과", cls: "bg-accent-soft text-accent" },
  WAR: { label: "클랜대전", tile: "대전", cls: "bg-ink text-bg" },
  POSTING: { label: "공고 · 지원", tile: "공고", cls: "bg-surface-2 text-ink" },
  NOTICE: { label: "공지", tile: "공지", cls: "bg-surface-2 text-dim" },
  REPORT: { label: "신고 결과", tile: "신고", cls: "bg-danger-soft text-danger" },
};

const pad = (n: number) => String(n).padStart(2, "0");
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const daysAgo = (iso: string, now = new Date()) => Math.round((dayStart(now) - dayStart(new Date(iso))) / 86400000);

/** 14:20 · 어제 22:41 · 3일 전 · 10.02 / 14:20 · Yesterday 22:41 · 3d ago · Oct 2 */
export function notificationTime(iso: string, now = new Date(), locale: "ko" | "en" = "ko") {
  const d = new Date(iso);
  const n = daysAgo(iso, now);
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const ko = locale === "ko";
  if (n <= 0) return hm;
  if (n === 1) return ko ? `어제 ${hm}` : `Yesterday ${hm}`;
  if (n <= 7) return ko ? `${n}일 전` : `${n}d ago`;
  return ko ? `${pad(d.getMonth() + 1)}.${pad(d.getDate())}` : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d);
}
/** 묶음 — 화면 문구는 messages notifications.group.* */
export const notificationGroup = (iso: string, now = new Date()): "today" | "yesterday" | "week" | "older" => {
  const n = daysAgo(iso, now);
  return n <= 0 ? "today" : n === 1 ? "yesterday" : n <= 7 ? "week" : "older";
};

// 목업 — 지금 시각 기준으로 만들어 오늘 · 어제 · 이번 주가 늘 채워져 보이게 합니다
const ago = (days: number, h: number, m: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
const N = (id: string, kind: NotificationKind, at: string, title: string, body: string, href: string, cta: string, dm: boolean, unread = false): AppNotification => ({
  id, kind, at, title, body, href, cta, dm, unread,
});
export const mockNotifications = (): AppNotification[] => [
  N("n1", "APPLY", ago(0, 14, 20), "WinterBear 님이 「내일 매치 딜러 2명 급구」에 용병 신청을 보냈어요", "딜러 · 마스터 2 · 원하는 티어보다 낮아요", "/inbox?id=r1", "신청함에서 보기", true, true),
  N("n2", "POSTING", ago(0, 13, 5), "「OWCS Korea 로스터 메인탱커 영입」에 새 지원자가 있어요", "Sora · 탱커 · 그랜드마스터 — 조건 일치", "/me/org/postings/p1/applicants", "지원자 보기", true, true),
  N("n3", "WAR", ago(0, 11, 40), "[NOVA] Nova Esports가 결과를 먼저 입력했어요 · 확인해 주세요", "상대 입력 2 : 3 — 우리 기준 3 : 2", "/clans/war", "결과 확인", true, true),
  N("n4", "RESULT", ago(0, 9, 12), "[MOON] Moonlight가 대전 신청을 수락했어요", "10.11(토) 15:00 · 5판 3선승 · 상대 디스코드가 공개됐어요", "/inbox?id=s1", "디스코드 보기", true),
  N("n5", "APPLY", ago(1, 22, 41), "Kkomi 님이 오버워치 2 팀 가입을 신청했어요", "탱커 · 다이아몬드 1 · 모집 조건에 맞아요", "/inbox?id=r3", "신청함에서 보기", true),
  N("n6", "WAR", ago(1, 21, 0), "[SLD] Seoul Lions와 클랜대전이 확정됐어요", "출전 명단은 경기 1시간 전까지 정해요", "/clans/war", "명단 정하기", true),
  N("n7", "NOTICE", ago(1, 10, 0), "10월 8일(수) 새벽 2시~4시 서버 점검", "점검 시간 동안 로그인 · 지원 · 공고 등록을 할 수 없어요", "/notices", "공지 보기", false),
  N("n8", "REPORT", ago(3, 16, 2), "신고하신 공고가 숨김 처리됐어요", "「오버워치 2 대리 랭크 구합니다」 · 연락처 외부 유도", "/notices", "자세히", false),
  N("n9", "RESULT", ago(4, 18, 15), "「주말 오후 5판 3선승 매치」 신청이 마감됐어요", "다른 클랜과 매치가 잡혔어요", "/clans/board", "다른 글 보기", false),
  N("n10", "POSTING", ago(5, 12, 30), "지원하신 「아카데미 코치 모집」 결과가 나왔어요 · 합격", "Gen.G Esports Academy · 이후 일정은 구단이 연락드려요", "/postings/p14", "공고 보기", true),
];
