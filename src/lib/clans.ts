// 클랜 — 등록 · 디스코드 서버 인증
// 클랜은 아마추어 팀 유형입니다. 디스코드 서버 확인 → 운영팀 승인 → 인증 클랜.

import { GameTitle } from "./types";

/** 모든 게임 공통. ASIA 는 각 게임의 JP · PACIFIC · AP · OCE · 동남아를 묶습니다 */
export type ClanServer = "KR" | "ASIA" | "NA";
export const CLAN_SERVERS: ClanServer[] = ["KR", "ASIA", "NA"];
export const ASIA_OF: Record<GameTitle, string> = {
  "오버워치 2": "JP · PACIFIC",
  발로란트: "AP",
  "리그 오브 레전드": "JP · OCE · 동남아",
};

/** 디스코드 서버 최소 멤버 수 (봇 제외) — 서버 정책과 같아야 합니다 */
export const CLAN_MIN_MEMBERS = 5;
/** 승인 후 첫 클랜대전부터 시작하는 레이팅 */
export const CLAN_START_RATING = 1000;

export interface DiscordServerCheck {
  serverId: string;
  name: string;
  members: number;
  /** 디스코드 서버가 만들어진 시각 (UTC ISO) — 화면에는 discordAge() 로 "1년 2개월" 처럼 */
  createdAt: string;
  /** 봇을 초대한 계정이 서버 주인이거나 '서버 관리' 권한 보유 */
  inviterIsAdmin: boolean;
  /** 최근 7일 메시지 있음 */
  recentActivity: boolean;
  /** 생성 30일 미만 — 통과는 하되 운영팀이 활동 기록을 함께 봄 */
  isNew: boolean;
}

export interface ClanDraft {
  name: string;
  tag: string;
  game: GameTitle;
  server: ClanServer;
  intro: string;
}

export const isClanTag = (t: string) => /^[A-Za-z0-9]{2,5}$/.test(t.trim());

/** 서버 생성 시각 → "1년 2개월" · "3개월" · "5일" */
export function discordAge(createdAt: string, now = new Date(), locale: "ko" | "en" = "ko"): string {
  const c = new Date(createdAt);
  const days = Math.max(0, Math.floor((+now - +c) / 86400000));
  let months = (now.getFullYear() - c.getFullYear()) * 12 + now.getMonth() - c.getMonth();
  if (now.getDate() < c.getDate()) months -= 1;
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (locale === "en") {
    const u = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
    if (months < 1) return u(days, "day");
    return y ? (m ? `${u(y, "yr")} ${u(m, "mo")}` : u(y, "yr")) : u(m, "mo");
  }
  if (months < 1) return `${days}일`;
  return y ? (m ? `${y}년 ${m}개월` : `${y}년`) : `${m}개월`;
}
/** 서버 시각(UTC ISO) → "방금" · "12분 전" · "3시간 전" · "어제" · "4일 전" · "10.02". ISO 가 아니면(목업) 그대로 */
export function agoLabel(iso: string, now = new Date()): string {
  const t = Date.parse(iso);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(iso) || Number.isNaN(t)) return iso;
  const min = Math.floor((+now - t) / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  if (min < 60 * 24) return `${Math.floor(min / 60)}시간 전`;
  if (min < 60 * 48) return "어제";
  if (min < 60 * 24 * 7) return `${Math.floor(min / 1440)}일 전`;
  const d = new Date(t);
  return `${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}
/** 서버 시각(UTC ISO) → "2026.10.03". ISO 가 아니면(목업) 그대로 */
export function dayLabel(iso: string): string {
  const t = Date.parse(iso);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(iso) || Number.isNaN(t)) return iso;
  const d = new Date(t);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}
/** 서버 시각(UTC ISO) → "2024.06". ISO 가 아니면(목업 "2024.06") 그대로 */
export function monthLabel(iso: string): string {
  const t = Date.parse(iso);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(iso) || Number.isNaN(t)) return iso;
  const d = new Date(t);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}`;
}
const daysAgo = (days: number) => new Date(Date.now() - days * 86400000).toISOString();

/** 목업 — /me/clan/new?discord=pass|fewMembers|notAdmin 로 실패 화면도 볼 수 있습니다 */
export const MOCK_DISCORD: Record<"pass" | "fewMembers" | "notAdmin", DiscordServerCheck> = {
  pass: { serverId: "1129…4471", name: "Busan Barrier 🛡", members: 38, createdAt: daysAgo(430), inviterIsAdmin: true, recentActivity: true, isNew: false },
  fewMembers: { serverId: "1201…0932", name: "BSB 연습방", members: 3, createdAt: daysAgo(5), inviterIsAdmin: true, recentActivity: true, isNew: true },
  notAdmin: { serverId: "0988…1120", name: "부산 오버워치 모임", members: 214, createdAt: daysAgo(731), inviterIsAdmin: false, recentActivity: true, isNew: false },
};

/* ─────────── 클랜 프로필 · 가입 신청 ─────────── */

export type ClanRole = "LEADER" | "STAFF" | "MEMBER";
export const CLAN_ROLE_LABEL: Record<ClanRole, string> = { LEADER: "클랜장", STAFF: "운영진", MEMBER: "클랜원" };
/** 보는 사람 — 화면이 세션(GET /api/auth/me · /api/players/me)으로 정합니다.
 *  leader = 클랜장 · 운영진(가입 신청을 받음), org = 구단 · 관리자 계정(가입 못 함) */
export type ClanViewer = "guest" | "player" | "member" | "leader" | "org";

export interface ClanMember {
  playerId: string;
  nickname: string;
  role: ClanRole;
  position: string;
  tier: string;
  matches: number;
  joinedAt: string; // YYYY.MM
  isNew?: boolean;
  /** 팀별 [포지션, 티어] — 여러 게임 팀에 속할 수 있습니다 */
  games?: Partial<Record<GameTitle, [string, string]>>;
}
/** 게임 팀 — 레이팅 · 리그 · 명단 · 모집은 팀마다 따로 */
export interface ClanDivision {
  game: GameTitle;
  server: ClanServer;
  /** 팀장 playerId — 대신 만든 클랜 팀은 null */
  leadId: string | null;
  rating: number;
  /** 리그 이름 또는 "배치 중" — 대신 만든 클랜 팀은 null */
  league: string | null;
  /** 팀별 모집 (없으면 클랜 recruiting 을 대표 게임에 씀) */
  recruit?: DivisionRecruit;
  record?: { w: number; l: number };
  rank?: { value: number; of: number } | null;
}
export interface DivisionRecruit {
  open: boolean;
  want: string[];
  minTier: string;
}
/** 확정된 클랜대전 — 서버는 게임 팀마다 최근 20경기 (score · ratingDelta 는 이 클랜 기준) */
export interface ClanMatch {
  matchId: string;
  result: "W" | "L";
  opponent: { tag: string; name: string };
  kind: "매치" | "시즌 리그";
  /** 어느 게임 팀 경기인지 (없으면 대표 팀) — 팀별로 거를 때 씀 */
  game?: GameTitle;
  /** 경기 시각 (서버는 UTC ISO, 목업은 "YYYY.MM.DD") — dayLabel 로 표시 */
  date: string;
  score: string;
  ratingDelta: number;
  note?: string;
}
export interface JoinRequest {
  requestId: string;
  playerId: string;
  nickname: string;
  position: string;
  tier: string;
  when: string;
  message: string;
  /** 들어가려는 팀 */
  game?: GameTitle;
}
export interface ClanProfile {
  clanId: string;
  tag: string;
  name: string;
  game: GameTitle;
  server: ClanServer;
  verified: boolean;
  foundedYear: number;
  intro: string;
  about: string;
  rating: number;
  division: 1 | 2;
  rank: { value: number; of: number };
  record: { w: number; l: number };
  schedule: string;
  voice: string;
  leaderName: string;
  /** 클랜원에게만 내려옵니다 */
  discordInvite?: string;
  recruiting: { open: boolean; positions: string[]; minTier: string; response: string; postingId?: string };
  members: ClanMember[];
  /** 게임 팀 (없으면 game · server 로 하나) */
  divisions?: ClanDivision[];
  matches: ClanMatch[];
  /** 클랜장·운영진에게만 */
  requests?: JoinRequest[];
  /** 내 가입 신청이 대기 중인지 (선수) */
  myRequestPending?: boolean;
  /** 운영자가 대신 만든 미가입 클랜 (lftall-api #112) — 클랜원 · 레이팅 · 경기 없음, 사이트 안 가입 신청 대신 externalJoinUrl */
  managed?: boolean;
  /** "가입하러 가기" 주소 (디스코드 초대 · 카카오톡 오픈채팅) — managed 클랜만 */
  externalJoinUrl?: string;
  /** 클랜 로고 (lftall-api #118) — 없으면 빠짐, 화면은 태그 · 게임 로고 */
  logoUrl?: string;
}

/** 프로필에 붙는 소속 표시 — GET /api/players/{id} 의 clan */
export interface ClanBadge {
  clanId: string;
  tag: string;
  name: string;
  role: ClanRole;
}

const mm = (playerId: string, nickname: string, role: ClanRole, position: string, tier: string, matches: number, joinedAt: string): ClanMember => ({
  playerId, nickname, role, position, tier, matches, joinedAt,
});

export const mockClanProfile: ClanProfile = {
  clanId: "c1",
  tag: "BSB",
  name: "Busan Barrier",
  game: "오버워치 2",
  server: "KR",
  verified: true,
  foundedYear: 2023,
  intro: "매주 화·목 정기 내전, 다이아 이상 환영. 부산 지역 대회 꾸준히 나가요.",
  about:
    "부산·경남 기반 오버워치 2 클랜입니다. 2023년 동네 PC방 모임으로 시작해 지금은 KR 서버 클랜대전 1부에서 뛰고 있어요.\n\n정기 내전은 화·목 21시, 주말에는 다른 클랜과 스크림을 잡습니다. 대회는 부산 e스포츠 아마추어 리그와 OW 커뮤니티 컵에 꾸준히 나가요.",
  rating: 1284,
  division: 1,
  rank: { value: 7, of: 142 },
  record: { w: 18, l: 7 },
  schedule: "화·목 21:00 내전 · 주말 스크림",
  voice: "디스코드 필수",
  leaderName: "barrier_kim",
  discordInvite: "discord.gg/busanbarrier",
  recruiting: { open: true, positions: ["탱커", "힐러"], minTier: "다이아몬드", response: "보통 하루 안에 답해요", postingId: "p1" },
  members: [
    mm("pl-301", "barrier_kim", "LEADER", "탱커", "그랜드마스터", 25, "2023.04"),
    mm("pl-302", "Seagull_bs", "STAFF", "딜러", "마스터", 24, "2023.04"),
    mm("pl-204", "Haewol", "STAFF", "힐러", "그랜드마스터", 22, "2023.09"),
    mm("pl-303", "Moa", "MEMBER", "힐러", "마스터", 19, "2024.01"),
    mm("pl-304", "Gyeol", "MEMBER", "딜러", "다이아몬드", 17, "2024.02"),
    mm("pl-305", "Jangsan", "MEMBER", "탱커", "마스터", 15, "2024.06"),
    mm("pl-306", "Rin", "MEMBER", "딜러", "그랜드마스터", 14, "2024.08"),
    mm("pl-307", "Daebyeon", "MEMBER", "힐러", "다이아몬드", 9, "2025.01"),
    mm("pl-308", "ToTo", "MEMBER", "딜러", "다이아몬드", 6, "2025.03"),
    mm("pl-309", "Kkomi", "MEMBER", "탱커", "다이아몬드", 4, "2025.07"),
  ],
  matches: [
    { matchId: "m1", game: "오버워치 2", result: "W", opponent: { tag: "MOON", name: "Moonlight" }, kind: "매치", date: "2026.10.03", score: "3 : 1", ratingDelta: 18, note: "부산 · 일리오스 · 서킷 로얄 · 왕의 길" },
    { matchId: "m2", game: "오버워치 2", result: "W", opponent: { tag: "NOVA", name: "Nova Esports" }, kind: "시즌 리그", date: "2026.09.28", score: "3 : 2", ratingDelta: 12, note: "5세트" },
    { matchId: "m3", result: "L", opponent: { tag: "OVC", name: "Overclock Academy" }, kind: "매치", date: "2026.09.24", score: "1 : 3", ratingDelta: -9, note: "상대 레이팅 1,402" },
    { matchId: "m4", result: "W", opponent: { tag: "SLD", name: "Seoul Lions" }, kind: "시즌 리그", date: "2026.09.21", score: "3 : 0", ratingDelta: 15, note: "완봉" },
    { matchId: "m5", result: "W", opponent: { tag: "DGN", name: "Daegu Nights" }, kind: "매치", date: "2026.09.17", score: "3 : 1", ratingDelta: 10 },
  ],
  requests: [
    { requestId: "q1", playerId: "pl-401", nickname: "WinterBear", position: "탱커", tier: "마스터", when: "2시간 전", message: "화·목 21시 내전 참여 가능합니다. 메인 라인하르트, 서브 윈스턴이에요." },
    { requestId: "q2", playerId: "pl-402", nickname: "lumi_heal", position: "힐러", tier: "다이아몬드", when: "어제", message: "부산 사는 대학생이에요! 대회 경험 쌓고 싶어서 신청합니다." },
    { requestId: "q3", playerId: "pl-403", nickname: "ggwp1004", position: "딜러", tier: "플래티넘", when: "2일 전", message: "열심히 하겠습니다" },
  ],
};

/* ─────────── 클랜 관리 (/me/clan) ─────────── */

/** 모집 설정 + 기본 정보 — PATCH /api/clans/{id} */
export interface ClanSettings {
  /** 팀별 모집 — PUT /api/clans/{id}/divisions/{game}/recruit */
  recruit: Partial<Record<GameTitle, DivisionRecruit>>;
  open: boolean;
  want: string[];
  minTier: string;
  /** 최소 티어 미만은 신청 자체를 막음 (끄면 받고 "티어 미달" 표시) */
  autoDecline: boolean;
  response: string;
  name: string;
  tag: string;
  intro: string;
  schedule: string;
  /** 클랜원에게 보이는 디스코드 초대 링크 (discord.gg/…) — "" 면 지움. 클랜장 · 운영진 */
  discordInvite: string;
  /** 클랜 로고 — uploadFile(…, "CLAN_LOGO") 로 올린 주소, "" 면 지움, 안 보내면 그대로. 클랜장만 (lftall-api #118) */
  logoUrl?: string;
}
/** GET /api/clans/{id}/discord — 봇이 클랜 디스코드 서버에 아직 있는지 (클랜장 · 운영진). 봇이 없으면 name · members 는 null */
export interface ClanDiscordStatus {
  serverId: string;
  name: string | null;
  members: number | null;
  botPresent: boolean;
}
/** 초대 링크 → 열 수 있는 주소 (목업은 "discord.gg/…" 처럼 https 가 없음) */
export const inviteHref = (invite: string) => (/^https?:\/\//.test(invite) ? invite : `https://${invite}`);
export type ClanManageRole = "leader" | "staff";
/** 관리 화면용 신청 — 클랜대전 경기 수 · 연결된 디스코드까지 (when 은 서버 시각 ISO) */
export interface ManageJoinRequest extends JoinRequest {
  /** 클랜대전 경기 수 (다른 클랜에서 뛴 것 포함) */
  warMatches: number;
  discord: string;
}

export const divisionsOf = (c: ClanProfile): ClanDivision[] =>
  c.divisions ?? [{ game: c.game, server: c.server, leadId: c.members.find((m) => m.role === "LEADER")?.playerId ?? "", rating: CLAN_START_RATING, league: "배치 중" }];

/** 관리 화면 설정 — 팀별 모집은 divisions[].recruit (없으면 대표 팀은 recruiting), 자동 거절은 서버가 안 내려줘서 끔 */
export const settingsOf = (c: ClanProfile): ClanSettings => ({
  recruit: {
    [c.game]: { open: c.recruiting.open, want: c.recruiting.positions, minTier: c.recruiting.minTier },
    ...(c.divisions ?? []).reduce((a, d) => (d.recruit ? { ...a, [d.game]: { ...d.recruit } } : a), {}),
  },
  open: c.recruiting.open,
  want: c.recruiting.positions,
  minTier: c.recruiting.minTier,
  autoDecline: false,
  response: c.recruiting.response,
  name: c.name,
  tag: c.tag,
  intro: c.intro,
  schedule: c.schedule,
  discordInvite: c.discordInvite ?? "",
  logoUrl: c.logoUrl ?? "",
});

export const mockManageRequests: ManageJoinRequest[] = [
  { requestId: "q1", playerId: "pl-401", nickname: "WinterBear", position: "탱커", tier: "마스터", when: "2시간 전", warMatches: 12, discord: "winterbear#2041", message: "화·목 21시 내전 참여 가능합니다. 메인 라인하르트, 서브 윈스턴이에요." },
  { requestId: "q2", playerId: "pl-402", nickname: "lumi_heal", position: "힐러", tier: "다이아몬드", when: "어제", warMatches: 0, discord: "lumi#0520", message: "부산 사는 대학생이에요! 대회 경험 쌓고 싶어서 신청합니다." },
  { requestId: "q3", playerId: "pl-403", nickname: "ggwp1004", position: "딜러", tier: "플래티넘", when: "2일 전", warMatches: 0, discord: "ggwp#1004", message: "열심히 하겠습니다" },
];

/* ── 목업: 오버워치 2 + 발로란트 두 팀 ── */
{
  const VAL: Record<string, [string, string]> = { "pl-302": ["척후대", "초월자"], "pl-304": ["타격대", "불멸"], "pl-307": ["감시자", "다이아몬드"], "pl-309": ["전략가", "초월자"] };
  mockClanProfile.members.forEach((m) => {
    m.games = { [mockClanProfile.game]: [m.position, m.tier], ...(VAL[m.playerId] ? { 발로란트: VAL[m.playerId] } : {}) };
  });
  mockClanProfile.members.push(
    { playerId: "pl-311", nickname: "Viper_kr", role: "MEMBER", position: "감시자", tier: "불멸", matches: 6, joinedAt: "2026.03", games: { 발로란트: ["감시자", "불멸"] } },
    { playerId: "pl-312", nickname: "jett_main", role: "MEMBER", position: "타격대", tier: "초월자", matches: 3, joinedAt: "2026.06", games: { 발로란트: ["타격대", "초월자"] } },
  );
  mockClanProfile.divisions = [
    { game: "오버워치 2", server: "KR", leadId: "pl-301", rating: 1284, league: "마스터", record: { w: 18, l: 7 }, rank: { value: 7, of: 142 } },
    { game: "발로란트", server: "KR", leadId: "pl-302", rating: 1000, league: "배치 중", recruit: { open: true, want: ["감시자"], minTier: "초월자" }, record: { w: 0, l: 0 }, rank: null },
  ];
  mockManageRequests.forEach((r) => (r.game = "오버워치 2"));
  Object.assign(mockManageRequests[2], { game: "발로란트", position: "타격대", tier: "플래티넘" });
}
