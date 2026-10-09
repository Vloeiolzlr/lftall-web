// 관리자 계정 — 데이터 형태 · 권한 표 · 목업
// 실서비스: GET /api/admin/admins (SUPER 만)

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
  lastLocation?: string;
  twoFactor: boolean;
  invite?: { at: string; by: string; expires: string };
  disabled?: { at: string; by: string; reason: string };
}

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
  { adminId: "ad-1", name: "준호", email: "junho@lftall.gg", level: "SUPER", status: "ACTIVE", joinedAt: "2026.01.10", lastLoginAt: "10.05 15:40", lastLocation: "서울 · 211.234.*.*", twoFactor: true },
  { adminId: "ad-2", name: "민지", email: "minji@lftall.gg", level: "OPERATOR", status: "ACTIVE", joinedAt: "2026.03.02", lastLoginAt: "10.05 14:22", lastLocation: "서울 · 175.223.*.*", twoFactor: true },
  { adminId: "ad-3", name: "서연", email: "seoyeon@lftall.gg", level: "OPERATOR", status: "ACTIVE", joinedAt: "2026.05.18", lastLoginAt: "10.04 18:15", lastLocation: "부산 · 59.10.*.*", twoFactor: true },
  { adminId: "ad-4", name: "도윤", email: "doyun@lftall.gg", level: "OPERATOR", status: "INVITED", twoFactor: false, invite: { at: "10.04 11:00", by: "최고관리자 준호", expires: "10.07 11:00" } },
  {
    adminId: "ad-5", name: "지훈", email: "jihoon@lftall.gg", level: "OPERATOR", status: "DISABLED", joinedAt: "2026.02.14", lastLoginAt: "08.30 19:02", lastLocation: "서울 · 1.234.*.*",
    twoFactor: true, disabled: { at: "09.01 10:00", by: "최고관리자 준호", reason: "퇴사" },
  },
];
