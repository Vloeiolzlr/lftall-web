// 관리자 지원 내역 — 데이터 형태 · 목업 (lftall-api #175)
// 실서비스: GET /api/admin/members/{memberId}/applications · GET /api/admin/postings/{postingId}/applications
//          GET /api/admin/applications/{applicationId} (열 때마다 처리 기록 「지원서 열람」)
// 시각은 ISO UTC → 화면에서 adminTime(). 취소한 지원도 옵니다 (canceledAt)
import type { ApplicationStatus } from "./applications";
import type { ApplyAnswer } from "./types";

/** 목록 한 줄 — 닉네임 · 게임 · 지원 포지션은 지원 시점, 공고 제목 · 구단 이름은 지금 값 */
export interface AdminApplication {
  applicationId: string;
  postingId: string;
  postingTitle: string;
  orgId: string;
  orgName: string;
  /** 지원한 회원 (회원 관리의 memberId). 비회원 지원이면 없어요 */
  memberId?: string;
  /** 선수 프로필 id (/players/{id}) */
  playerId?: string;
  /** 비회원 지원이면 없어요 */
  nickname?: string;
  gameTitle?: string;
  appliedPosition?: string;
  /** ISO UTC */
  appliedAt: string;
  status: ApplicationStatus;
  /** 지원을 취소한 시각 (ISO UTC). 취소하면 지원서 답은 바로 지워져요 */
  canceledAt?: string;
  message: string;
  /** 구단이 지원자 화면에서 처음 본 시각 (ISO UTC, lftall-api #181). 없으면 아직 안 봄 (그 전 지원은 기록 없음) */
  orgViewedAt?: string;
  /** 비회원 지원이면 true (lftall-api #231) — memberId · playerId · nickname · gameTitle 이 없어요 */
  guest?: boolean;
}

/** 지원서 상세 — 답의 파일 주소는 관리자용(/api/admin/applications/files/{id}), 열면 처리 기록 「지원서 첨부 열람」 */
export interface AdminApplicationDetail {
  application: AdminApplication;
  answers?: ApplyAnswer[];
  /** 보관 기간이 지나 답을 지운 시각 (ISO UTC) */
  answersPurgedAt?: string;
  /** 구단 메모 (구단 안에서 쓰는 것) */
  memo?: string;
}

/** 전체 목록 상태 거르기 — CANCELED = 취소한 것만, 나머지는 취소 안 한 것 중 그 상태 */
export type AdminApplicationFilter = "REVIEW" | "HOLD" | "PASS" | "FAIL" | "CANCELED";
/** 전체 목록 최대 건수 (서버와 같음) */
export const ADMIN_APPLICATION_SEARCH_LIMIT = 200;

/** 목록 최대 건수 (서버와 같음) */
export const ADMIN_APPLICATION_LIMIT = 500;

const SHOT = "https://picsum.photos/seed/lftall-tier/320/200";

export const mockAdminApplications: AdminApplication[] = [
  {
    applicationId: "aa1", postingId: "p90", postingTitle: "오버워치 2 대리 랭크 구합니다 (급구)", orgId: "o90", orgName: "boost_master",
    memberId: "m2", playerId: "pl-112", nickname: "Faker_real", gameTitle: "오버워치 2", appliedPosition: "탱커",
    appliedAt: "2026-10-04T03:10:00Z", status: "REVIEW", message: "메인 탱커로 지원합니다. 주말 저녁 가능해요.",
  },
  {
    applicationId: "aa2", postingId: "p90", postingTitle: "오버워치 2 대리 랭크 구합니다 (급구)", orgId: "o90", orgName: "boost_master",
    memberId: "m4", playerId: "pl-327", nickname: "night_ow", gameTitle: "오버워치 2", appliedPosition: "딜러",
    appliedAt: "2026-10-03T12:00:00Z", status: "FAIL", canceledAt: "2026-10-03T15:20:00Z", message: "",
  },
  {
    applicationId: "aa3", postingId: "p91", postingTitle: "연봉 1억 보장 발로란트 프로팀 모집", orgId: "o91", orgName: "Phoenix Rising",
    memberId: "m2", playerId: "pl-112", nickname: "Faker_real", gameTitle: "발로란트", appliedPosition: "감시자",
    appliedAt: "2026-10-01T08:30:00Z", status: "PASS", message: "작년 대학리그 출전 경험 있습니다.",
    orgViewedAt: "2026-10-01T11:05:00Z",
  },
  {
    applicationId: "aa4", postingId: "p91", postingTitle: "연봉 1억 보장 발로란트 프로팀 모집", orgId: "o91", orgName: "Phoenix Rising",
    guest: true, appliedPosition: "감시자", appliedAt: "2026-10-02T09:00:00Z", status: "REVIEW", message: "",
  },
];

export function mockAdminApplicationDetail(id: string): AdminApplicationDetail | undefined {
  const application = mockAdminApplications.find((a) => a.applicationId === id);
  if (!application) return undefined;
  if (application.canceledAt) return { application, answersPurgedAt: application.canceledAt };
  return {
    application,
    memo: application.status === "PASS" ? "2차 스크림 확정" : undefined,
    answers: [
      { questionId: "q1", type: "SHORT", title: "본명", value: "김하린" },
      { questionId: "q2", type: "DATE", title: "생년월일", value: "2006-03-01" },
      { questionId: "q3", type: "FILE", title: "티어 캡처", values: [SHOT] },
    ],
  };
}
