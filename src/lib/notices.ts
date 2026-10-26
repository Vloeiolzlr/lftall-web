// 사용자 쪽 공지 — 종류 · 새 글 판정 · 본 공지 · 닫은 상단 띠 기억 · 목업
// 실서비스: GET /api/notices?kind= (게시 중만) · GET /api/notices/{id} · GET /api/notices/pinned

export type NoticeKindCode = "MAINT" | "UPDATE" | "POLICY" | "EVENT";

export interface Notice {
  noticeId: string;
  kind: NoticeKindCode;
  title: string;
  /** 상단 띠 한 줄 보조 문구 (선택) */
  summary?: string;
  body: string;
  /** 점검 일시·영향 같은 요약 칸 (선택) */
  info?: { k: string; v: string }[];
  pinned: boolean;
  publishedAt: string; // YYYY-MM-DD
  /** 내용이 바뀌면 닫았던 상단 띠가 다시 뜹니다 */
  updatedAt: string;
}

export const NOTICE_KIND: Record<NoticeKindCode, { label: string; cls: string }> = {
  MAINT: { label: "점검", cls: "bg-danger-soft text-danger" },
  UPDATE: { label: "업데이트", cls: "bg-accent-soft text-accent" },
  POLICY: { label: "정책 변경", cls: "bg-surface-2 text-ink" },
  EVENT: { label: "이벤트", cls: "bg-surface-2 text-ink" },
};
export const NOTICE_KIND_TABS: ["ALL" | NoticeKindCode, string][] = [
  ["ALL", "전체"],
  ["MAINT", "점검"],
  ["UPDATE", "업데이트"],
  ["POLICY", "정책 변경"],
  ["EVENT", "이벤트"],
];

/** 게시 3일 이내 = 새 글 */
export function isNewNotice(n: Notice, today = new Date()) {
  const [y, m, d] = n.publishedAt.split("-").map(Number);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return (+t - +new Date(y, m - 1, d)) / 86400000 <= 3;
}
export const dotDate = (iso: string) => iso.replaceAll("-", ".");

/* ── 본 새 글 — 공지사항을 열면 그때 있던 새 글을 이 브라우저에 기억 (메뉴 "새 글 N" 에서 빠짐) ── */
const SEEN_KEY = "lftall-seen-notices";

function readSeen(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
  } catch {
    return [];
  }
}
/** 새 글(3일 이내) 중 아직 안 본 것 */
export const unseenNew = (list: Notice[]) => {
  const seen = readSeen();
  return list.filter((n) => isNewNotice(n) && !seen.includes(n.noticeId));
};
export function markNoticesSeen(ids: string[]) {
  const seen = readSeen();
  if (ids.every((id) => seen.includes(id))) return;
  // 최근 30개만 남깁니다
  const next = [...seen.filter((id) => !ids.includes(id)), ...ids].slice(-30);
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {
    // 저장이 막힌 브라우저는 배지가 그대로 남아요
  }
}
export const noticeOrder = (a: Notice, b: Notice) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt);

/* ── 닫은 상단 띠 — 공지 ID + 수정 시각으로 기억 (내용이 바뀌면 다시 뜸) ── */
const DISMISS_KEY = "lftall-dismissed-notices";
export const NOTICE_DISMISS_EVENT = "lftall:notice-dismiss";
const keyOf = (n: Pick<Notice, "noticeId" | "updatedAt">) => `${n.noticeId}@${n.updatedAt}`;

function readDismissed(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(DISMISS_KEY) ?? "[]");
  } catch {
    return [];
  }
}
export const isDismissed = (n: Pick<Notice, "noticeId" | "updatedAt">) => readDismissed().includes(keyOf(n));
export function setDismissed(n: Pick<Notice, "noticeId" | "updatedAt">, on: boolean) {
  const key = keyOf(n);
  // 최근 20개만 남깁니다
  const next = [...readDismissed().filter((k) => k !== key), ...(on ? [key] : [])].slice(-20);
  window.localStorage.setItem(DISMISS_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(NOTICE_DISMISS_EVENT));
}

export const mockPublicNotices: Notice[] = [
  {
    noticeId: "n1", kind: "MAINT", pinned: true, publishedAt: "2026-10-05", updatedAt: "2026-10-05T09:52",
    title: "10월 8일(수) 새벽 2시~4시 서버 점검", summary: "로그인·지원·공고 등록이 잠시 멈춰요",
    info: [
      { k: "일시", v: "2026.10.08(수) 02:00 ~ 04:00" },
      { k: "영향", v: "사이트 전체 — 로그인 · 지원 · 공고 등록" },
    ],
    body: "더 안정적인 서비스를 위해 서버 점검을 진행합니다.\n점검 시간 동안 로그인·지원·공고 등록을 할 수 없습니다.\n\n작성 중인 공고나 프로필은 점검 시작 전에 저장해 주세요. 점검이 끝나면 별도 안내 없이 바로 이용할 수 있습니다.\n\n이용에 불편을 드려 죄송합니다.",
  },
  {
    noticeId: "n2", kind: "UPDATE", pinned: false, publishedAt: "2026-10-01", updatedAt: "2026-10-01T08:40",
    title: "지원하기에 디스코드 DM 알림이 추가됐어요",
    body: "구단이 지원을 받으면 디스코드 DM으로 바로 알려 드립니다.\n설정 → 알림에서 디스코드를 연결하세요. 연결하지 않아도 이메일 알림은 그대로 받을 수 있습니다.",
  },
  {
    noticeId: "n6", kind: "UPDATE", pinned: false, publishedAt: "2026-09-26", updatedAt: "2026-09-26T10:00",
    title: "선수 찾기에 주요 영웅 · 챔피언 · 요원 검색이 생겼어요",
    body: "선수 프로필에 적은 주요 영웅·챔피언·요원으로도 검색할 수 있습니다. 내 프로필 편집에서 입력해 보세요.",
  },
  {
    noticeId: "n5", kind: "MAINT", pinned: false, publishedAt: "2026-09-24", updatedAt: "2026-09-24T14:58",
    title: "9월 24일 긴급 점검 완료 안내",
    body: "9월 24일 오후 발생한 로그인 오류를 수정했습니다. 이용에 불편을 드려 죄송합니다.",
  },
  {
    noticeId: "n7", kind: "POLICY", pinned: false, publishedAt: "2026-09-15", updatedAt: "2026-09-15T11:00",
    title: "개인정보처리방침 개정 안내 (9월 22일 시행)",
    body: "디스코드 연동 기능 추가에 따라 수집 항목(디스코드 아이디)과 이용 목적을 추가했습니다.\n자세한 내용은 개인정보처리방침 페이지를 확인해 주세요.",
  },
  {
    noticeId: "n8", kind: "EVENT", pinned: false, publishedAt: "2026-09-05", updatedAt: "2026-09-05T09:00",
    title: "프로필 완성하고 OWCS 굿즈 받아가세요",
    body: "9월 30일까지 프로필 필수 항목을 모두 채운 선수 중 50명을 추첨해 OWCS 굿즈를 드립니다.",
  },
  {
    noticeId: "n9", kind: "UPDATE", pinned: false, publishedAt: "2026-09-01", updatedAt: "2026-09-01T09:00",
    title: "LFTALL 정식 오픈",
    body: "지역에 상관없이 팀을 찾는 선수와 구단을 잇는 LFTALL이 정식으로 문을 열었습니다.",
  },
];
