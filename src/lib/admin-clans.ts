// 관리자 클랜 심사 — 데이터 형태 · 체크리스트 · 반려 사유 · 목업
// 실서비스: GET /api/admin/clans?status=PENDING|REJECTED|APPROVED (디스코드 자동 확인을 통과한 신청만)
// 시각은 ISO 8601 UTC. 디스코드 봇은 메시지 수 대신 최근 7일 활동 여부만 봐요 (lftall-api #39)

import { ClanServer } from "./clans";
import { GameTitle } from "./types";

export type ClanReviewStatus = "PENDING" | "APPROVED" | "REJECTED";

/** 신청한 게임 팀 — existing 은 이미 인증돼 운영 중인 팀 (팀 추가 신청일 때) */
export interface ClanTeamApplication {
  game: GameTitle | string;
  server: ClanServer;
  lead: string;
  members: number;
  existing?: boolean;
  /** [닉네임, 포지션, 티어] — 디스코드 연결 + 게임 프로필 등록한 클랜원 (티어는 본인 입력값) */
  roster?: [string, string, string][];
}

/** 낮은 → 높은 티어 — 분포를 높은 순으로 보여주고 상위 3티어를 강조할 때 씀 */
export const CLAN_TIER_ORDER: Record<string, string[]> = {
  "오버워치 2": ["브론즈", "실버", "골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챔피언"],
  발로란트: ["아이언", "브론즈", "실버", "골드", "플래티넘", "다이아몬드", "초월자", "불멸", "레디언트"],
  "리그 오브 레전드": ["아이언", "브론즈", "실버", "골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챌린저"],
};

export interface ClanApplication {
  clanId: string;
  tag: string;
  name: string;
  /** NEW: 새 클랜 · ADD_TEAM: 인증된 클랜이 새 게임 팀을 여는 신청 */
  kind: "NEW" | "ADD_TEAM";
  teams: ClanTeamApplication[];
  intro: string;
  /** "닉네임 · 이메일" */
  applicant: string;
  /** ISO */
  submittedAt: string;
  status: ClanReviewStatus;
  discord: {
    name: string;
    serverId: string;
    /** "닉네임 (서버 주인|관리자)" — 서버는 지금 "(관리자)" 만 보냄 */
    inviter: string;
    members: number;
    /** 디스코드 서버 생성 시각 (ISO) — 화면에서 serverAge() 로 "1년 2개월" */
    createdAt: string;
    /** 최근 7일 안에 메시지가 있었는지 */
    recentActivity: boolean;
    /** 봇이 확인한 시각 (ISO) */
    checkedAt: string;
    /** 생성 30일 미만 */
    isNew: boolean;
  };
  /** 서버가 찾아준 비슷한 이름의 구단·클랜 */
  similar: string[];
  /** ISO */
  decidedAt?: string;
  /** "운영자 민지 · 메모" / "운영자 서연 · 서버 활동 부족 · 재신청 가능" */
  decision?: string;
}

export const CLAN_REJECT_REASONS = ["이름·태그 부적절", "구단·클랜 사칭", "서버 활동 부족", "소개 내용 부족", "중복 신청", "기타"];

export const CLAN_REVIEW_ITEMS: { key: "name" | "impersonate" | "activity" | "intro"; label: string; note: string }[] = [
  { key: "name", label: "이름·태그가 운영정책에 맞아요", note: "욕설·광고·특정인 비하가 없고, 다른 팀과 헷갈리지 않아요" },
  { key: "impersonate", label: "프로 구단·다른 클랜을 사칭하지 않아요", note: "" },
  { key: "activity", label: "서버가 실제로 운영되고 있어요", note: "" },
  { key: "intro", label: "소개가 클랜 활동과 맞아요", note: "모집 대상 · 활동 방식이 드러나요" },
];

/** 활동 적음 기준 — 서버 생성 30일 미만이거나 최근 7일 동안 메시지가 없음 */
export const isLowActivity = (c: ClanApplication) => c.discord.isNew || !c.discord.recentActivity;
export const clanRisks = (c: ClanApplication) =>
  [c.discord.isNew ? "신생 서버" : "", c.similar.length ? "이름 유사" : "", !c.discord.recentActivity ? "활동 적음" : ""].filter(Boolean);

/** 디스코드 서버 나이 — "4일" · "3개월" · "1년 2개월" (보는 사람 시간대 기준) */
export function serverAge(createdAt: string, now = new Date()) {
  const t = new Date(createdAt);
  if (Number.isNaN(+t)) return "-";
  let months = (now.getFullYear() - t.getFullYear()) * 12 + (now.getMonth() - t.getMonth());
  if (now.getDate() < t.getDate()) months -= 1;
  if (months < 1) return `${Math.max(0, Math.floor((+now - +t) / 86400000))}일`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return y ? `${y}년${m ? ` ${m}개월` : ""}` : `${m}개월`;
}

/** 이번 심사로 새로 열리는 팀 */
export const freshTeams = (c: ClanApplication) => c.teams.filter((t) => !t.existing);
/** 목록·머리 로고 — 새로 여는 팀의 게임 */
export const leadGame = (c: ClanApplication) => (freshTeams(c)[0] ?? c.teams[0]).game;

export function clanRejectMessage(c: Pick<ClanApplication, "tag" | "name">, reasons: string[], allowResubmit: boolean) {
  return `안녕하세요, LFTALL 운영팀입니다.\n[${c.tag}] ${c.name} 클랜 신청이 아래 사유로 반려되었습니다.\n\n· ${(reasons.length ? reasons : ["사유"]).join("\n· ")}\n\n${
    allowResubmit ? "내용을 고친 뒤 다시 신청해 주세요." : "같은 디스코드 서버로는 다시 신청할 수 없습니다."
  }`;
}

export const mockClanApplications: ClanApplication[] = [
  {
    clanId: "c1", tag: "BSB", name: "Busan Barrier", kind: "NEW",
    teams: [{ game: "오버워치 2", server: "KR", lead: "barrier_kim", members: 24, roster: [["barrier_kim", "탱커", "그랜드마스터 3"], ["Jangsan", "탱커", "마스터 2"], ["Seagull_bs", "딜러", "마스터 1"], ["Rin", "딜러", "그랜드마스터 4"], ["Gyeol", "딜러", "다이아몬드 2"], ["Haewol", "힐러", "마스터 3"], ["Moa", "힐러", "마스터 4"], ["Daebyeon", "힐러", "다이아몬드 1"]] }, { game: "발로란트", server: "KR", lead: "Seagull_bs", members: 9, roster: [["Seagull_bs", "척후대", "초월자 2"], ["Rin", "타격대", "불멸 3"], ["Haewol", "감시자", "다이아몬드 1"], ["Viper_kr", "감시자", "불멸 2"], ["jett_main", "타격대", "초월자 1"]] }], intro: "매주 화·목 정기 내전, 다이아 이상 환영. 부산 지역 대회 꾸준히 나가요.",
    applicant: "barrier_kim · kim@busanbarrier.gg", submittedAt: "2026-10-02T12:14:00Z", status: "PENDING",
    discord: { name: "Busan Barrier 🛡", serverId: "1129…4471", inviter: "barrier_kim (서버 주인)", members: 38, createdAt: "2025-08-01T10:00:00Z", recentActivity: true, checkedAt: "2026-10-02T12:14:00Z", isNew: false },
    similar: [],
  },
  {
    clanId: "c2", tag: "NOVA", name: "Nova Esports", kind: "NEW", teams: [{ game: "발로란트", server: "KR", lead: "nova_lead", members: 8, roster: [["nova_lead", "전략가", "초월자 3"], ["kite", "타격대", "초월자 1"], ["Sol", "척후대", "다이아몬드 1"], ["heal_bot", "감시자", "초월자 2"], ["Mio", "타격대", "다이아몬드 2"]] }], intro: "발로란트 아마추어 대회 준비 클랜입니다. 초월자 이상.",
    applicant: "nova_lead · lead@novagg.kr", submittedAt: "2026-10-04T01:02:00Z", status: "PENDING",
    discord: { name: "NOVA", serverId: "1188…0217", inviter: "nova_lead (관리자)", members: 12, createdAt: "2026-09-11T08:00:00Z", recentActivity: true, checkedAt: "2026-10-04T01:02:00Z", isNew: true },
    similar: ["NOVA Gaming (프로 구단 · 인증)"],
  },
  {
    clanId: "c3", tag: "T1", name: "T1 Academy Clan", kind: "NEW", teams: [{ game: "리그 오브 레전드", server: "KR", lead: "faker_fan99", members: 6, roster: [["faker_fan99", "미드", "골드 2"], ["jgl_king", "정글", "실버 1"], ["adc77", "원딜", "골드 4"]] }], intro: "T1 공식 아카데미 클랜입니다",
    applicant: "faker_fan99 · ff99@gmail.com", submittedAt: "2026-10-04T23:40:00Z", status: "PENDING",
    discord: { name: "롤 친목방", serverId: "1210…7781", inviter: "faker_fan99 (서버 주인)", members: 7, createdAt: "2026-10-01T09:00:00Z", recentActivity: false, checkedAt: "2026-10-04T23:40:00Z", isNew: true },
    similar: ["T1 (프로 구단 · 인증)", "T1 Overwatch (프로 구단 · 인증)"],
  },
  {
    clanId: "c6", tag: "SLD", name: "Seoul Lions", kind: "ADD_TEAM",
    teams: [{ game: "오버워치 2", server: "KR", lead: "lion_king", members: 27, existing: true, roster: [["lion_king", "탱커", "마스터 1"], ["Roar", "딜러", "그랜드마스터 5"], ["Mane", "딜러", "마스터 2"], ["Pride", "힐러", "마스터 3"], ["Cub", "힐러", "다이아몬드 1"]] }, { game: "발로란트", server: "KR", lead: "Roar", members: 6, roster: [["Roar", "타격대", "불멸 1"], ["Pounce", "척후대", "초월자 2"], ["Den", "감시자", "초월자 3"], ["Fang", "전략가", "다이아몬드 1"], ["Tail", "타격대", "다이아몬드 2"]] }],
    intro: "오버워치 서울 클랜, 이번 시즌부터 발로란트 팀을 새로 꾸려요.",
    applicant: "lion_king · king@seoullions.gg", submittedAt: "2026-10-04T09:30:00Z", status: "PENDING",
    discord: { name: "Seoul Lions 🦁", serverId: "1040…8823", inviter: "lion_king (서버 주인)", members: 61, createdAt: "2024-06-01T10:00:00Z", recentActivity: true, checkedAt: "2026-10-04T09:30:00Z", isNew: false },
    similar: [],
  },
  {
    clanId: "c4", tag: "MOON", name: "Moonlight", kind: "NEW", teams: [{ game: "오버워치 2", server: "ASIA", lead: "luna", members: 32, roster: [["luna", "힐러", "그랜드마스터 2"], ["Eclipse", "탱커", "마스터 1"], ["Tide", "딜러", "마스터 3"], ["Crescent", "딜러", "그랜드마스터 5"], ["Nyx", "힐러", "마스터 2"]] }], intro: "일본·한국 섞인 야간 클랜, 주말 스크림 위주",
    applicant: "luna · luna@moonlight.gg", submittedAt: "2026-09-28T10:00:00Z", status: "APPROVED",
    discord: { name: "Moonlight 🌙", serverId: "1033…5512", inviter: "luna (서버 주인)", members: 54, createdAt: "2024-09-20T10:00:00Z", recentActivity: true, checkedAt: "2026-09-28T10:00:00Z", isNew: false },
    similar: [], decidedAt: "2026-09-29T02:20:00Z", decision: "운영자 민지 · 활동 기록 양호",
  },
  {
    clanId: "c5", tag: "GG", name: "GG", kind: "NEW", teams: [{ game: "발로란트", server: "KR", lead: "ggggg", members: 5, roster: [["ggggg", "타격대", "플래티넘 2"], ["g2", "척후대", "골드 1"]] }], intro: "",
    applicant: "ggggg · gg@naver.com", submittedAt: "2026-09-25T14:51:00Z", status: "REJECTED",
    discord: { name: "gg", serverId: "1199…3301", inviter: "ggggg (서버 주인)", members: 5, createdAt: "2026-09-23T10:00:00Z", recentActivity: false, checkedAt: "2026-09-25T14:51:00Z", isNew: true },
    similar: [], decidedAt: "2026-09-26T01:05:00Z", decision: "운영자 서연 · 서버 활동 부족 · 재신청 가능",
  },
];
