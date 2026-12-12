// 대신 올리기 — 가입하지 않은 팀의 구단 · 공고를 운영자가 대신 만들어요 (팀에게 허락받은 경우만)
// 실서비스 (lftall-api #110): GET · POST /api/admin/managed-orgs · PATCH /api/admin/managed-orgs/{id}
//   POST /api/admin/managed-orgs/{id}/postings · GET · PATCH /api/admin/managed-postings/{id}
//   POST /api/admin/managed-orgs/{id}/handover — 숨김 · 마감 · 삭제는 공고 관리(/api/admin/postings/{id}/...) 그대로
// 클랜 (lftall-api #112): GET · POST /api/admin/managed-clans · PATCH /api/admin/managed-clans/{id}
//   POST /api/admin/managed-clans/{id}/recruits · GET · PATCH /api/admin/managed-recruits/{id}
//   POST /api/admin/managed-recruits/{id}/close · DELETE /api/admin/managed-recruits/{id}
//   POST /api/admin/managed-clans/{id}/handover { clanTag, memo } — 가입 · 승인된 클랜으로 옮겨요
// 선수 (lftall-api #126): GET · POST /api/admin/managed-players · GET · PATCH · DELETE /api/admin/managed-players/{id}
//   POST /api/admin/managed-players/{id}/handover { email, memo } — 그 선수 계정에 프로필을 붙여요 (playerId 그대로)
// 시각은 ISO UTC → 화면에서 adminTime()
import type { JobPostingDetail, OrgProfile, PlayerProfile } from "./types";
import type { ClanProfile } from "./clans";
import type { RecruitClanBrief, RecruitDetail } from "./clan-recruit";
import { mockOrgProfile } from "./mock-org-profile";
import { mockPostingDetail } from "./mock-posting-detail";

export type ManagedPostingStatus = "OPEN" | "CLOSED" | "HIDDEN";

/** 대신 올린 공고 한 줄 — 관리자 목록용 (허락 메모 포함) */
export interface ManagedPostingRow {
  postingId: string;
  title: string;
  status: ManagedPostingStatus;
  /** "지원하러 가기" 주소 (https · mailto) — 넘겨주기 전에는 늘 있어요 */
  externalApplyUrl?: string;
  /** 팀이 올린 원문 (X · 디스코드 글) */
  sourceUrl?: string;
  /** 허락받은 곳 · 날짜 (관리자만 봄) */
  permissionNote?: string;
  /** ISO UTC */
  createdAt: string;
}

/** GET /api/admin/managed-orgs 한 건 — 구단 프로필(managed: true, 연락처 없음) + 그 구단 공고. 최근 만든 구단 순 */
export interface ManagedOrg {
  org: OrgProfile;
  postings: ManagedPostingRow[];
}

/** GET /api/admin/managed-postings/{id} — 공고 상세 + 허락 메모 */
export interface ManagedPosting {
  posting: JobPostingDetail;
  permissionNote: string;
}

/** 대신 올린 공고 칸 — 폼 값 (sourceUrl 은 비워도 됨) */
export interface ManagedExtra {
  externalApplyUrl: string;
  sourceUrl: string;
  permissionNote: string;
}

/** POST /api/admin/managed-orgs/{id}/handover 응답 — orgId = 넘겨받은 구단, moved = 옮긴 공고 수 */
export interface HandedOver {
  orgId: string;
  moved: number;
}

export const EMPTY_MANAGED_EXTRA: ManagedExtra = { externalApplyUrl: "", sourceUrl: "", permissionNote: "" };

/** 서버와 같은 규칙 — 지원 링크는 http(s) · mailto:, 원문은 http(s) */
export const isApplyUrl = (s: string) => /^(https?:\/\/|mailto:)\S+$/i.test(s.trim());
export const isWebUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

/** 넘겨주기 에러 → 화면 문구 (없는 코드는 서버 message 그대로) */
export const HANDOVER_ERRORS: Record<string, string> = {
  ACCOUNT_NOT_FOUND: "그 이메일로 가입한 회원이 없어요.",
  NOT_ORG_ACCOUNT: "구단 계정에만 넘겨줄 수 있어요. 선수 계정이에요.",
  ACCOUNT_NOT_ACTIVE: "정지 · 탈퇴 대기 중인 계정이라 넘겨줄 수 없어요.",
  ORG_NOT_REGISTERED: "그 계정이 아직 구단 정보를 등록하지 않았어요. 등록한 뒤에 다시 해 주세요.",
};

export const managedStatusLabel = (s: ManagedPostingStatus) => (s === "OPEN" ? "모집 중" : s === "CLOSED" ? "마감" : "숨김");

/* ─────────── 클랜 (lftall-api #112) ─────────── */

export type ManagedRecruitStatus = "DRAFT" | "OPEN" | "CLOSED" | "HIDDEN";

/** 대신 올린 모집 글 한 줄 — 관리자 목록용 (허락 메모 포함) */
export interface ManagedRecruitRow {
  recruitId: string;
  title: string;
  status: ManagedRecruitStatus;
  /** YYYY-MM-DD — 상시 모집이면 없음 */
  closesAt?: string;
  sourceUrl?: string;
  permissionNote?: string;
  /** ISO UTC */
  createdAt: string;
}

/** GET /api/admin/managed-clans 한 건 — 클랜 프로필(managed: true, 클랜원 없음) + 그 클랜 모집 글. 최근 만든 클랜 순 */
export interface ManagedClan {
  clan: ClanProfile;
  recruits: ManagedRecruitRow[];
}

/** POST /api/admin/managed-clans · PATCH …/{id} 본문 — 게임은 표시값("오버워치 2")도 받아요 */
export interface ManagedClanForm {
  name: string;
  tag: string;
  intro: string;
  divisions: { game: string; server: string }[];
  /** "가입하러 가기" 주소 — 디스코드 초대 · 카카오톡 오픈채팅 (https) */
  externalJoinUrl: string;
  /** 클랜 로고 — uploadFile(…, "CLAN_LOGO") 로 올린 주소. 고칠 때 안 보내면 그대로, "" = 지움 (lftall-api #118) */
  logoUrl?: string;
}

/** GET /api/admin/managed-recruits/{id} — 모집 글 상세 + 허락 메모 */
export interface ManagedRecruit {
  recruit: RecruitDetail;
  permissionNote: string;
}

/** 대신 올린 모집 글 칸 — 폼 값 (sourceUrl 은 비워도 됨) */
export interface ManagedRecruitExtra {
  sourceUrl: string;
  permissionNote: string;
}

/** POST /api/admin/managed-clans/{id}/handover 응답 — moved = 옮긴 글 수, closed = 그 클랜에 게시 중 글이 있어서 마감으로 옮긴 수 */
export interface ClanHandedOver {
  clanId: string;
  moved: number;
  closed: number;
}

export const EMPTY_RECRUIT_EXTRA: ManagedRecruitExtra = { sourceUrl: "", permissionNote: "" };

/** 클랜 넘겨주기 에러 → 화면 문구 */
export const CLAN_HANDOVER_ERRORS: Record<string, string> = {
  CLAN_NOT_FOUND: "그 태그로 가입한 클랜이 없어요. 태그를 다시 확인해 주세요.",
  CLAN_NOT_APPROVED: "그 클랜이 아직 심사 중이에요. 승인된 뒤에 넘겨주세요.",
};

/** 모집 글 폼 머리말 · "우리 클랜 게임" — 대신 만든 클랜은 리그가 없어서 비워 둬요 */
export function managedClanBrief(c: ClanProfile): RecruitClanBrief {
  const logo = (g: string) => (g === "발로란트" ? "/games/valorant.svg" : g === "리그 오브 레전드" ? "/games/lol.png" : "/games/ow2.png");
  return {
    clanId: c.clanId,
    tag: c.tag,
    name: c.name,
    teams: (c.divisions ?? [{ game: c.game, server: c.server }]).map((d) => ({ game: d.game, server: d.server, league: "", logo: logo(d.game) })),
  };
}

export const recruitStatusLabel = (s: ManagedRecruitStatus) =>
  s === "OPEN" ? "모집 중" : s === "DRAFT" ? "임시저장" : s === "CLOSED" ? "마감" : "숨김";

/* ─────────── 선수 (lftall-api #126) ─────────── */

/** GET /api/admin/managed-players 한 건 — 프로필(managed: true, contact 포함) + 허락 메모 + 만든 시각. 최근 만든 순 */
export interface ManagedPlayer {
  player: PlayerProfile;
  permissionNote: string;
  /** ISO UTC */
  createdAt: string;
}

/** 대신 등록 칸 — 프로필 칸 밖에 따로 보내는 값. ageConfirmed 는 만들 때만 (서버가 필수로 봄) */
export interface ManagedPlayerExtra {
  /** 연락처 1개 — 디스코드 아이디 · 오픈채팅 링크 등 (200자, 비워도 됨) */
  contact: string;
  /** 허락받은 곳 · 날짜 (필수 500자, 관리자만 봄) */
  permissionNote: string;
  /** 만 14세 이상 확인 */
  ageConfirmed: boolean;
}

/** POST /api/admin/managed-players/{id}/handover 응답 — playerId 는 그대로 (주소가 안 바뀜) */
export interface PlayerHandedOver {
  playerId: string;
}

/** 대신 등록 저장 에러 → 화면 문구 (없는 코드는 서버 message 그대로) */
export const MANAGED_PLAYER_ERRORS: Record<string, string> = {
  UNDER_14: "만 14세 미만은 대신 등록할 수 없어요. 태어난 해를 확인해 주세요.",
  NICKNAME_TAKEN: "이미 가입한 회원이 쓰는 닉네임이에요. 다른 닉네임으로 바꿔 주세요.",
};

/** 선수 넘겨주기 에러 → 화면 문구 */
export const PLAYER_HANDOVER_ERRORS: Record<string, string> = {
  ACCOUNT_NOT_FOUND: "그 이메일로 가입한 회원이 없어요.",
  NOT_PLAYER_ACCOUNT: "선수 계정에만 넘겨줄 수 있어요. 구단 계정이에요.",
  ACCOUNT_NOT_ACTIVE: "정지 · 탈퇴 대기 중인 계정이라 넘겨줄 수 없어요.",
  PROFILE_ALREADY_SAVED: "그 선수가 이미 자기 프로필을 저장했어요. 선수 본인이 동의했으면 아래 '덮어쓰기'를 켜고 다시 넘겨주세요.",
  PROFILE_HIDDEN: "그 선수의 프로필이 신고로 숨겨져 있어서 덮어쓸 수 없어요.",
  NICKNAME_TAKEN: "다른 회원이 이 닉네임을 쓰고 있어요. 대신 등록한 프로필의 닉네임을 바꾼 뒤 다시 넘겨주세요.",
};

/** 연락처가 링크인지 — 링크면 상세에서 새 창으로 열어요 */
export const isContactLink = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

/* ─────────── 목업 ─────────── */

export const mockManagedOrgs: ManagedOrg[] = [
  {
    org: {
      ...mockOrgProfile,
      orgId: "mo1",
      name: "Nova Esports",
      verified: false,
      level: "AMATEUR",
      gameTitle: "발로란트",
      league: "AMATEUR",
      founded: "2024년",
      rosterSize: 6,
      staffSize: 1,
      intro: "주말 오픈 대회에 나가는 발로란트 아마추어 팀입니다.",
      discord: undefined,
      email: undefined,
      logoUrl: undefined,
      sections: [],
      links: [{ kind: "X", label: "X", url: "https://x.com/nova_esports" }],
      managed: true,
    },
    postings: [
      {
        postingId: "mp1",
        title: "발로란트 감시자 구합니다 (주말 대회)",
        status: "OPEN",
        externalApplyUrl: "https://forms.gle/nova-sentinel",
        sourceUrl: "https://x.com/nova_esports/status/1",
        permissionNote: "2026-10-22 X DM 으로 팀장 허락",
        createdAt: "2026-10-22T03:00:00Z",
      },
      {
        postingId: "mp2",
        title: "발로란트 코치 모집",
        status: "CLOSED",
        externalApplyUrl: "mailto:nova.esports@gmail.com",
        permissionNote: "2026-10-15 디스코드 DM 으로 허락",
        createdAt: "2026-10-15T03:00:00Z",
      },
    ],
  },
];

/** 목업 GET /api/admin/managed-postings/{id} — 목록 한 줄로 상세를 만들어요 */
export function mockManagedPosting(id: string): ManagedPosting | null {
  for (const m of mockManagedOrgs) {
    const row = m.postings.find((p) => p.postingId === id);
    if (!row) continue;
    return {
      posting: {
        ...mockPostingDetail,
        postingId: row.postingId,
        title: row.title,
        gameTitle: "발로란트",
        position: "감시자",
        level: "AMATEUR",
        status: row.status === "CLOSED" ? "CLOSED" : "OPEN",
        org: { orgId: m.org.orgId, name: m.org.name, gameTitles: [m.org.gameTitle], region: "한국", verified: false, managed: true },
        questions: [],
        otherPostings: [],
        sourceUrl: row.sourceUrl,
        externalApplyUrl: row.externalApplyUrl,
      },
      permissionNote: row.permissionNote ?? "",
    };
  }
  return null;
}

/* ─────────── 목업 · 클랜 ─────────── */

/** 대신 만든 클랜 프로필 — 클랜원 · 레이팅 · 경기 없음 (서버와 같은 모양) */
export const mockManagedClanProfile: ClanProfile = {
  clanId: "mc1",
  tag: "NVS",
  name: "Nova Squad",
  game: "발로란트",
  server: "KR",
  verified: false,
  foundedYear: 2026,
  intro: "평일 밤 발로란트 내전 · 주말 친목 클랜이에요. 카카오톡 오픈채팅으로 들어와 주세요.",
  about: "",
  rating: 0,
  division: 2,
  rank: { value: 0, of: 0 },
  record: { w: 0, l: 0 },
  schedule: "",
  voice: "",
  leaderName: "",
  recruiting: { open: true, positions: [], minTier: "", response: "" },
  members: [],
  divisions: [
    { game: "발로란트", server: "KR", leadId: null, rating: 0, league: null, record: { w: 0, l: 0 }, rank: null },
    { game: "오버워치 2", server: "KR", leadId: null, rating: 0, league: null, record: { w: 0, l: 0 }, rank: null },
  ],
  matches: [],
  managed: true,
  externalJoinUrl: "https://open.kakao.com/o/nvsquad",
};

export const mockManagedClans: ManagedClan[] = [
  {
    clan: mockManagedClanProfile,
    recruits: [
      {
        recruitId: "mr1",
        title: "발로란트 · 오버워치 같이 할 클랜원 상시 모집",
        status: "OPEN",
        sourceUrl: "https://x.com/nova_squad/status/1",
        permissionNote: "2026-10-22 카카오톡 오픈채팅에서 클랜장 허락",
        createdAt: "2026-10-22T05:00:00Z",
      },
      {
        recruitId: "mr2",
        title: "여름 시즌 클랜원 모집",
        status: "CLOSED",
        closesAt: "2026-09-30",
        permissionNote: "2026-09-10 디스코드 DM 으로 허락",
        createdAt: "2026-09-10T05:00:00Z",
      },
    ],
  },
];

/** 목업 GET /api/admin/managed-recruits/{id} · GET /api/recruits/{id} — 목록 한 줄로 상세를 만들어요 */
export function mockManagedRecruit(id: string): ManagedRecruit | null {
  for (const m of mockManagedClans) {
    const row = m.recruits.find((r) => r.recruitId === id);
    if (!row) continue;
    const c = m.clan;
    const teams = c.divisions ?? [];
    return {
      recruit: {
        recruitId: row.recruitId,
        clanId: c.clanId,
        tag: c.tag,
        name: c.name,
        games: teams.map((d) => d.game),
        servers: [...new Set(teams.map((d) => d.server))],
        extraGames: [],
        title: row.title,
        activities: ["내전", "친목"],
        conditions: ["voice"],
        closesAt: row.closesAt ?? null,
        postedAt: row.createdAt,
        verified: false,
        members: 0,
        founded: String(c.foundedYear),
        teams: teams.map((d) => ({
          game: d.game,
          server: d.server,
          record: { w: 0, l: 0 },
          league: null,
          logo: d.game === "발로란트" ? "/games/valorant.svg" : d.game === "리그 오브 레전드" ? "/games/lol.png" : "/games/ow2.png",
        })),
        body: "평일 밤 10시 발로란트 내전, 주말에는 오버워치 친목 매치를 해요.\n\n실력보다 꾸준히 같이 할 분을 찾아요. 카카오톡 오픈채팅으로 들어와 주세요.",
        images: [],
        views: 41,
        owner: false,
        myRequestPending: false,
        managed: true,
        sourceUrl: row.sourceUrl,
        externalJoinUrl: c.externalJoinUrl,
      },
      permissionNote: row.permissionNote ?? "",
    };
  }
  return null;
}

/* ─────────── 목업 · 선수 ─────────── */

/** 대신 등록한 선수 — 목업 선수 찾기 목록(mock-players.ts)의 pl-601 과 같은 사람 */
export const mockManagedPlayers: ManagedPlayer[] = [
  {
    player: {
      playerId: "pl-601",
      nickname: "Saebyeok",
      birthYear: 2003,
      gameTitle: "발로란트",
      roles: ["PLAYER"],
      position: "척후대",
      subPositions: "감시자",
      currentTier: "레디언트",
      // 랭크 점수 · 서버 확인용 (#174)
      rankPoints: 812,
      rankServer: "KR",
      picks: "소바 · 페이드 · 게코",
      level: "AMATEUR",
      region: "한국",
      bio: "주말 오픈 대회 위주로 뛰는 척후대입니다. 정보 스킬로 팀 진입 타이밍을 잡는 걸 좋아합니다.",
      teamHistory: [{ teamName: "Nova Esports", period: "2025.06 – 2026.08", role: "선수", note: "주말 대회 주전" }],
      awards: [],
      links: [],
      openToOffers: true,
      views: 57,
      updatedAt: "2026-10-30T03:00:00Z",
      managed: true,
      contact: "https://open.kakao.com/o/saebyeok",
    },
    permissionNote: "2026-10-30 디스코드 DM 으로 본인 허락 (검색 노출 포함)",
    createdAt: "2026-10-30T03:00:00Z",
  },
];
