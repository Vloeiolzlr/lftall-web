// 관리자 계정 — 데이터 형태 · 권한 표 · 목업
// 실서비스: GET /api/admin/admins (SUPER 만)
// 시각(joinedAt · lastLoginAt · invite · disabled)은 ISO UTC — 화면에서 adminTime() 으로 표시

import { AdminLevel } from "./admin";

export type AdminAccountStatus = "ACTIVE" | "INVITED" | "DISABLED";

export interface AdminAccount {
  adminId: string;
  name: string;
  email: string;
  level: AdminLevel;
  status: AdminAccountStatus;
  joinedAt?: string;
  lastLoginAt?: string;
  /** 마지막 로그인 IP 를 가린 값 ("211.234.*.*") */
  lastLocation?: string;
  twoFactor: boolean;
  invite?: { at: string; by: string; expires: string };
  /** reason 은 비어 있을 수 있어요 (비활성화 요청에 사유 칸이 없음) */
  disabled?: { at: string; by: string; reason: string };
}

/** 관리자 계정 처리 실패 코드 → 화면 문구 (lftall-api #51) */
export const ADMIN_ACCOUNT_ERRORS: Record<string, string> = {
  ADMIN_EMAIL_TAKEN: "이미 관리자로 등록된 이메일입니다.",
  EMAIL_IN_USE: "일반 회원이 쓰고 있는 이메일이라 초대할 수 없습니다.",
  MAIL_FAILED: "초대 메일을 보내지 못해 초대하지 않았습니다. 잠시 후 다시 시도해 주세요.",
  LAST_SUPER: "마지막 최고관리자라 등급을 낮추거나 끌 수 없습니다.",
  SELF_CHANGE: "내 계정의 등급 · 상태는 다른 최고관리자가 바꿀 수 있습니다.",
  NOT_INVITED: "이미 초대 상태가 아니에요. 목록을 다시 불러왔습니다.",
  NOT_ACTIVE: "이미 활성 상태가 아니에요. 목록을 다시 불러왔습니다.",
  NOT_DISABLED: "이미 비활성 상태가 아니에요. 목록을 다시 불러왔습니다.",
};

export const LEVEL_OPTIONS: { value: AdminLevel; label: string; desc: string }[] = [
  { value: "SUPER", label: "최고관리자", desc: "모든 메뉴와 되돌릴 수 없는 처리(영구 정지·탈퇴·삭제), 관리자 계정까지 다룹니다." },
  { value: "OPERATOR", label: "운영자", desc: "심사·신고·회원·공고·배너·공지의 일상 처리를 합니다. 되돌릴 수 없는 처리와 시스템 메뉴는 막혀 있습니다." },
];
export const levelLabel = (l: AdminLevel) => (l === "SUPER" ? "최고관리자" : "운영자");

/** 등급별 권한 — 서버 정책과 같아야 합니다 */
export const PERMISSIONS: [string, boolean, boolean][] = [
  ["대시보드 · 지표 보기", true, true],
  ["구단 인증 승인 · 반려", true, true],
  ["신고 처리 (숨김 · 경고 · 기간 정지)", true, true],
  ["회원 영구 정지", true, false],
  ["회원 탈퇴 처리", true, false],
  ["공고 숨김 · 강제 마감", true, true],
  ["공고 삭제", true, false],
  ["배너 · 서비스 공지 관리", true, true],
  ["관리자 초대 · 등급 변경", true, false],
  ["전체 처리 기록 보기", true, false],
];

export const mockAdminAccounts: AdminAccount[] = [
  { adminId: "ad-1", name: "준호", email: "junho@lftall.gg", level: "SUPER", status: "ACTIVE", joinedAt: "2026-01-10T01:00:00Z", lastLoginAt: "2026-10-05T06:40:00Z", lastLocation: "211.234.*.*", twoFactor: true },
  { adminId: "ad-2", name: "민지", email: "minji@lftall.gg", level: "OPERATOR", status: "ACTIVE", joinedAt: "2026-03-02T01:00:00Z", lastLoginAt: "2026-10-05T05:22:00Z", lastLocation: "175.223.*.*", twoFactor: true },
  { adminId: "ad-3", name: "서연", email: "seoyeon@lftall.gg", level: "OPERATOR", status: "ACTIVE", joinedAt: "2026-05-18T01:00:00Z", lastLoginAt: "2026-10-04T09:15:00Z", lastLocation: "59.10.*.*", twoFactor: true },
  { adminId: "ad-4", name: "도윤", email: "doyun@lftall.gg", level: "OPERATOR", status: "INVITED", twoFactor: false, invite: { at: "2026-10-04T02:00:00Z", by: "최고관리자 준호", expires: "2026-10-07T02:00:00Z" } },
  {
    adminId: "ad-5", name: "지훈", email: "jihoon@lftall.gg", level: "OPERATOR", status: "DISABLED", joinedAt: "2026-02-14T01:00:00Z", lastLoginAt: "2026-08-30T10:02:00Z", lastLocation: "1.234.*.*",
    twoFactor: true, disabled: { at: "2026-09-01T01:00:00Z", by: "최고관리자 준호", reason: "" },
  },
];
