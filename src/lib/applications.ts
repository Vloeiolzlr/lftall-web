import { ApplyAnswer, GameTitle, PostingLevel } from "./types";

/** GET /api/org/postings/{id}/applications 의 한 줄 — 지원 시점 프로필 스냅샷 + 연락처.
 *  guest = 비회원 지원 (lftall-api #231): 프로필 · 연락처 · 메시지 · notices 가 오지 않아요 (답 · 지원 포지션 · 상태 · 메모만).
 *  화면에서는 guestView() 로 빈 칸을 채워서 씁니다 */
export interface ApplicationItem {
  applicationId: string;
  playerId: string;
  nickname: string;
  level: PostingLevel;
  gameTitle: GameTitle;
  /** 선수 프로필의 주 포지션 (지원 시점) */
  position: string;
  /** 지원 포지션 — 포지션 여러 개 공고에서 고른 것 (lftall-api #121, 그 전 지원은 없어요 → position) */
  appliedPosition?: string;
  currentTier: string;
  region: string;
  /** YYYY-MM-DD */
  appliedAt: string;
  message: string;
  email: string;
  /** 디스코드 미연결이면 비어 있습니다 */
  discord?: string;
  /** 처리 상태 — REVIEW(검토 중) · HOLD(보류, 구단만) · PASS(합격) · FAIL(불합격 · 선수에게는 "마감됨") */
  status?: ApplicationStatus;
  /** 구단 안에서만 보이는 메모 (300자) */
  memo?: string;
  /** 선수에게 보낸 결과 알림 기록 — 같은 결과는 다시 보내지 않아요 */
  notices?: ApplicationNotice[];
  /** 지원서 답 (질문 순서). 질문 없는 공고였거나 지웠으면 없어요 */
  answers?: ApplyAnswer[];
  /** 보관 기간(공고 마감 후 90일)이 지나 답을 지운 시각 */
  answersPurgedAt?: string;
  /** 비회원 지원이면 true (#231) — 회원 지원이면 없어요 */
  guest?: boolean;
}

/** 비회원 지원 줄의 빠진 칸을 빈 값으로 채워요 — 화면 코드가 글자 칸을 그대로 써도 깨지지 않게 */
export function guestView(a: ApplicationItem): ApplicationItem {
  if (!a.guest) return a;
  return {
    ...a,
    playerId: a.playerId ?? "",
    nickname: a.nickname ?? "",
    position: a.position ?? a.appliedPosition ?? "",
    currentTier: a.currentTier ?? "",
    region: a.region ?? "",
    message: a.message ?? "",
    email: a.email ?? "",
  };
}

export type ApplicationStatus = "REVIEW" | "HOLD" | "PASS" | "FAIL";
export type ApplicationNotice = { kind: "PASS" | "FAIL"; at: string };

export const APPLICATION_STATUS: Record<ApplicationStatus, { label: string; cls: string }> = {
  REVIEW: { label: "검토 중", cls: "bg-surface-2 text-ink" },
  HOLD: { label: "보류", cls: "bg-surface-2 text-dim" },
  PASS: { label: "합격", cls: "bg-accent-soft text-accent" },
  FAIL: { label: "불합격", cls: "bg-danger-soft text-danger" },
};

/** 상태를 바꿀 때 선수에게 알림이 가는지 — 서버도 같은 규칙
 *  · 보류 · 검토 중: 알림 없음
 *  · 마지막으로 보낸 결과와 같은 결과: 다시 보내지 않음
 *  · 다른 결과로 처음 / 뒤집힘: 한 번 보냄 (뒤집힘이면 "결과 변경" 문구) */
export function noticeFor(to: ApplicationStatus, notices: ApplicationNotice[] = []): "none" | "first" | "flip" | "already" {
  if (to !== "PASS" && to !== "FAIL") return "none";
  const last = notices[notices.length - 1];
  if (!last) return "first";
  return last.kind === to ? "already" : "flip";
}

// 지원자 목록 목업 — 공고 p1(T1 Overwatch · 탱커 · 그랜드마스터 이상) 기준
export const mockApplications: Record<string, ApplicationItem[]> = {
  p1: [
    { applicationId: "a1", playerId: "pl-301", nickname: "Sora", level: "PRO", gameTitle: "오버워치 2", position: "탱커", currentTier: "그랜드마스터", region: "한국", appliedAt: "2026-09-09", email: "sora.tank@gmail.com", discord: "@sora_tank", message: "메인탱커 2년차입니다. 평일 저녁 스크림 가능하고, 트라이아웃 일정 맞출 수 있어요.",
      answers: [
        { questionId: "name", type: "SHORT", title: "본명", value: "김소라" },
        { questionId: "birth", type: "DATE", title: "생년월일", value: "2005-04-12" },
        { questionId: "battletag", type: "SHORT", title: "배틀태그", value: "Sora#31245" },
        { questionId: "tier", type: "FILE", title: "티어 캡처 (현재 · 시즌 최고)", values: ["/brand/lftall-mark-512.png"] },
        { questionId: "replay", type: "LONG", title: "리플레이 코드", value: "A1B2C3 — 왕의 길\nD4E5F6 — 일리오스" },
      ] },
    { applicationId: "a2", playerId: "pl-204", nickname: "Haewol", level: "PRO", gameTitle: "오버워치 2", position: "탱커", currentTier: "챔피언", region: "한국", appliedAt: "2026-09-08", email: "haewol.tank@gmail.com", discord: "haewol#2041", status: "PASS", memo: "트라이아웃 10/12(일) 오후 2시 확정 · 콜 능력 좋음", notices: [{ kind: "PASS", at: "10.08" }], message: "OWCS Korea 오픈 디비전 본선 2회 진출했습니다. 라인전 주도권을 잡는 공격적인 메인탱커이고, 궁극기 사이클을 팀 콜에 맞춰 조정하는 걸 강점으로 생각합니다.\n현재 2군 코치도 겸하고 있어 밴픽 리뷰와 스크림 피드백도 함께 도울 수 있어요. 주 5회 이상 스크림 가능합니다." },
    { applicationId: "a3", playerId: "pl-322", nickname: "Ttori", level: "AMATEUR", gameTitle: "오버워치 2", position: "탱커", currentTier: "마스터", region: "한국", appliedAt: "2026-09-06", email: "ttori.ow@naver.com", message: "", status: "HOLD", memo: "디스코드 미연결 — 이메일로 연락 후 판단" },
    { applicationId: "a4", playerId: "pl-318", nickname: "Neon", level: "PRO", gameTitle: "오버워치 2", position: "딜러", appliedPosition: "탱커", currentTier: "그랜드마스터", region: "한국", appliedAt: "2026-09-05", email: "neon.flex@gmail.com", discord: "@neon_flex", message: "원래 딜러지만 오프탱 서브로 2시즌 뛰었습니다. 메인탱커 포지션 전환 의향 있어요." },
    // 비회원 지원 (#231) — 구단 질문 답만
    { applicationId: "a8", guest: true, appliedPosition: "탱커", appliedAt: "2026-09-10", status: "REVIEW",
      answers: [
        { questionId: "name", type: "SHORT", title: "닉네임 · 디스코드", value: "Tank_guest · tank_guest#0001" },
        { questionId: "tier", type: "FILE", title: "티어 캡처 (현재 · 시즌 최고)", values: ["/brand/lftall-mark-512.png"] },
      ] } as ApplicationItem,
    { applicationId: "a5", playerId: "pl-327", nickname: "Gyeol", level: "AMATEUR", gameTitle: "오버워치 2", position: "탱커", currentTier: "그랜드마스터", region: "한국", appliedAt: "2026-09-03", email: "gyeol@kakao.com", discord: "@gyeol", message: "대학리그 우승 팀 메인탱커입니다.", status: "FAIL", notices: [{ kind: "FAIL", at: "10.07" }], answersPurgedAt: "2026-10-01T03:00:00Z" },
  ],
  p2: [
    { applicationId: "a6", playerId: "pl-331", nickname: "Mint", level: "PRO", gameTitle: "오버워치 2", position: "힐러", currentTier: "마스터", region: "한국", appliedAt: "2026-09-07", email: "mint.heal@gmail.com", discord: "@mint", message: "메인 서포터 3년차입니다." },
    { applicationId: "a7", playerId: "pl-335", nickname: "Lumi", level: "AMATEUR", gameTitle: "오버워치 2", position: "힐러", currentTier: "다이아몬드", region: "한국", appliedAt: "2026-09-02", email: "lumi@naver.com", message: "" },
  ],
};

/** 화면에 보여주는 공고 쪽 지원자 수 — GET /api/org/postings 응답의 applicantCount · hasNewApplicants 자리 */
export function applicantSummary(postingId: string, today = new Date()) {
  const list = mockApplications[postingId] ?? [];
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const fresh = list.some((a) => {
    const [y, m, d] = a.appliedAt.split("-").map(Number);
    return (t - new Date(y, m - 1, d).getTime()) / 86400000 <= 1;
  });
  return { count: list.length, hasNew: fresh };
}
