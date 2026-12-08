import { UserRole } from "./types";

export type AlertChannel = "email" | "dm";
export type LoginMethod = "EMAIL" | "GOOGLE" | "DISCORD";

/** 계정 칸의 로그인 방식 이름 (한국어 — 설정 화면은 messages settings.login.*) */
export const LOGIN_LABEL: Record<LoginMethod, string> = { EMAIL: "이메일", GOOGLE: "구글", DISCORD: "디스코드" };

/** 디스코드 연결에서 돌아올 때 ?discord=error&code= 의 code → 안내 문구 (설정 화면은 messages settings.discordError.*) */
export const DISCORD_ERROR: Record<string, string> = {
  DISCORD_TAKEN: "다른 회원이 이미 연결한 디스코드 계정입니다",
  DISCORD_CANCELED: "디스코드 연결을 취소했습니다",
  DISCORD_STATE: "연결 시간이 지났습니다. 다시 시도해 주세요",
  DISCORD_FAILED: "디스코드 연결에 실패했습니다. 잠시 후 다시 시도해 주세요",
};

export type AlertDef = { id: string; label: string; desc: string };
export type AlertPref = { email: boolean; dm: boolean };

export type DiscordLink = {
  connected: boolean;
  displayName?: string;
  handle?: string;
  /** YYYY-MM-DD */
  connectedAt?: string;
};

/** GET /api/me/settings 응답 — 관리자 계정은 404 */
export type AccountSettings = {
  role: Exclude<UserRole, "ADMIN">;
  loginMethod: LoginMethod;
  email: string;
  /** 화면에 보이는 역할 설명 — 구단이면 "구단 (T1 Overwatch 관리자)" */
  roleLabel: string;
  discord: DiscordLink;
  alerts: Record<string, AlertPref>;
  /** 알림 · 디스코드 DM · 이메일 언어 (lftall-api #161). 가입 때 화면 언어, 로그인 중 언어 버튼 · 설정에서 바뀜 */
  locale?: "ko" | "en";
};

// 이름 · 설명은 한국어 (관리자 화면도 씀) — 설정 화면은 messages settings.alerts.{역할}.{종류}
// 알림 스위치 = 알림 종류(src/lib/notifications.ts 의 NotificationKind)와 같은 id.
// 사이트 알림은 스위치와 상관없이 항상 쌓이고, 여기서는 이메일 · 디스코드 DM 만 켜고 끕니다.
export const ALERTS: Record<Exclude<UserRole, "ADMIN">, AlertDef[]> = {
  PLAYER: [
    { id: "APPLY", label: "받은 신청", desc: "내 글 · 내 클랜에 대전 · 용병 · 가입 신청이 오면 알려드려요. (클랜장 · 운영진 · 글쓴이)" },
    { id: "RESULT", label: "신청 결과", desc: "내가 보낸 신청이 수락되거나 마감되면 알려드려요." },
    { id: "WAR", label: "클랜대전", desc: "경기 확정 · 결과 입력 요청 · 확정 · 분쟁 판정을 알려드려요." },
    { id: "POSTING", label: "공고 · 지원", desc: "지원한 공고의 결과(합격 · 마감)와 공고 변경을 알려드려요." },
    { id: "NOTICE", label: "서비스 공지", desc: "점검, 약관 변경 같은 중요한 안내만 보내요." },
    { id: "REPORT", label: "신고 결과", desc: "내가 한 신고가 처리되면 알려드려요." },
  ],
  ORG: [
    { id: "POSTING", label: "공고 · 지원", desc: "내 공고에 새 지원자가 생기거나 마감 3일 전이 되면 알려드려요." },
    { id: "NOTICE", label: "서비스 공지", desc: "점검, 약관 변경 같은 중요한 안내만 보내요." },
    { id: "REPORT", label: "신고 결과", desc: "내가 한 신고가 처리되면 알려드려요." },
  ],
  // 주최자 (#142) — 대회 글 승인 · 반려 소식도 "서비스 공지" 스위치로 가요 (반려 · 숨김은 스위치와 상관없이 감)
  HOST: [
    { id: "NOTICE", label: "서비스 공지", desc: "점검, 약관 변경 같은 중요한 안내와 내 대회 글 승인 소식을 보내요." },
    { id: "REPORT", label: "신고 결과", desc: "내가 한 신고가 처리되면 알려드려요." },
  ],
};

export function mockSettings(role: Exclude<UserRole, "ADMIN">, loginMethod: LoginMethod = "GOOGLE"): AccountSettings {
  const isOrg = role === "ORG";
  const isHost = role === "HOST";
  return {
    role,
    loginMethod,
    email: isOrg ? "manager@t1.gg" : isHost ? "cup@weeklycup.gg" : "sora.tank@gmail.com",
    roleLabel: isOrg ? "구단 (T1 Overwatch 관리자)" : isHost ? "주최자" : "선수",
    locale: "ko",
    discord:
      loginMethod === "DISCORD"
        ? { connected: true, displayName: isOrg ? "T1 Overwatch 매니저" : "Sora", handle: isOrg ? "@t1_ow_manager" : "@sora_tank", connectedAt: "2026-09-14" }
        : { connected: false },
    // 기본값 (서버와 같음, 8-6): 이메일은 전부 꺼짐 · 신청 · 결과 · 대전 · 지원은 DM 켬. 예외: 구단 「공고 · 지원」 이메일 켬 (lftall-api #181)
    alerts: isHost
      ? { NOTICE: { email: false, dm: false }, REPORT: { email: false, dm: false } }
      : isOrg
      ? { POSTING: { email: true, dm: true }, NOTICE: { email: false, dm: false }, REPORT: { email: false, dm: false } }
      : {
          APPLY: { email: false, dm: true },
          RESULT: { email: false, dm: true },
          WAR: { email: false, dm: true },
          POSTING: { email: false, dm: true },
          NOTICE: { email: false, dm: false },
          REPORT: { email: false, dm: false },
        },
  };
}
