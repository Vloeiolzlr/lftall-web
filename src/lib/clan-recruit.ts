// 클랜원 모집 글 — 클랜 전체 단위 (게임 팀 단위 아님)
// 실서비스: POST /api/clans/{id}/recruits · PATCH /api/clans/{id}/recruits/{recruitId} · GET /api/recruits

export const RECRUIT_ACTS = ["내전", "클랜대전", "스크림", "대회", "친목"] as const;
export const RECRUIT_CONDS = [
  ["voice", "디스코드 음성 필수"],
  ["adult", "성인"],
  ["twice", "주 2회 이상 참여"],
] as const;
export const RECRUIT_CLOSES = [
  ["7", "7일 뒤"],
  ["14", "14일 뒤"],
  ["30", "30일 뒤"],
  ["ALWAYS", "상시 모집"],
] as const;

export type RecruitCond = (typeof RECRUIT_CONDS)[number][0];
export type RecruitClose = (typeof RECRUIT_CLOSES)[number][0];
export type RecruitStatus = "DRAFT" | "OPEN" | "CLOSED";

export const EXTRA_GAMES_MAX = 5;
export const RECRUIT_IMAGE_MAX_MB = 10;
/** 모집 글 사진은 5장까지 (lftall-api #114) */
export const RECRUIT_IMAGE_MAX_COUNT = 5;
/** 서버(RECRUIT_IMAGE)가 받는 형식 — GIF 는 안 받아요 */
export const RECRUIT_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

/** 모집 글 사진 한 장 — 업로드 뒤 주소 · 원본 크기 (비율 자유 — 상세에 원본 비율 그대로) */
export interface RecruitImage {
  url: string;
  width: number;
  height: number;
}

/** 글쓰기 화면 머리말 · "우리 클랜 게임" 표시용 */
export interface RecruitClanBrief {
  clanId: string;
  tag: string;
  name: string;
  teams: { game: string; server: string; league: string; logo: string }[];
}

export interface RecruitFormValues {
  title: string;
  /** 클랜대전 없이 같이 즐기는 게임 — 자유 입력 */
  extraGames: string[];
  activities: string[];
  conditions: RecruitCond[];
  body: string;
  close: RecruitClose;
  /** 사진 0~5장, 올린 순서 (첫 장 = 대표) — 새 사진은 uploadFile(RECRUIT_IMAGE) 로 먼저 올린 주소 */
  images: RecruitImage[];
}

export const RECRUIT_DEFAULTS: RecruitFormValues = {
  title: "",
  extraGames: [],
  activities: ["내전", "클랜대전"],
  conditions: ["voice"],
  body: "",
  close: "14",
  images: [],
};

/** 마감일 (상시면 null) — YYYY-MM-DD */
export function recruitClosesAt(close: RecruitClose, from = new Date()): string | null {
  if (close === "ALWAYS") return null;
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + Number(close));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const mockRecruitClan: RecruitClanBrief = {
  clanId: "bsb",
  tag: "BSB",
  name: "Busan Barrier",
  teams: [
    { game: "오버워치 2", server: "KR", league: "마스터 리그", logo: "/games/ow2.png" },
    { game: "발로란트", server: "KR", league: "배치 중", logo: "/games/valorant.svg" },
  ],
};

/** 모집 목록 한 줄 — GET /api/recruits?game=&server=&act=&cond=&q= (OPEN 만, 최근 등록 순) */
export interface RecruitListItem {
  recruitId: string;
  clanId: string;
  tag: string;
  name: string;
  /** 클랜 게임 팀 */
  games: string[];
  servers: string[];
  extraGames: string[];
  title: string;
  activities: string[];
  conditions: RecruitCond[];
  /** YYYY-MM-DD, 상시면 null */
  closesAt: string | null;
  postedAt: string;
  /** 운영자가 대신 올린 글 (lftall-api #112) — "운영자 등록" 배지 */
  managed?: boolean;
}

const daysFrom = (n: number) => recruitClosesAt(String(n) as RecruitClose) ?? null;
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const RL = (id: string, clanId: string, tag: string, name: string, games: string[], title: string, activities: string[], conditions: RecruitCond[], dLeft: number | null, postedH: number, extraGames: string[] = []): RecruitListItem => ({
  recruitId: id, clanId, tag, name, games, servers: ["KR"], extraGames, title, activities, conditions,
  closesAt: dLeft === null ? null : daysFrom(dLeft), postedAt: hoursAgo(postedH),
});

export const mockRecruitList: RecruitListItem[] = [
  RL("rc1", "bsb", "BSB", "Busan Barrier", ["오버워치 2", "발로란트"], "부산 종합 클랜 Busan Barrier에서 함께할 클랜원 모집", ["내전", "클랜대전"], ["voice"], 12, 2, ["배틀그라운드"]),
  RL("rc2", "sld", "SLD", "Seoul Lions", ["오버워치 2", "발로란트"], "서울 Seoul Lions · 발로란트 팀 새로 꾸려요, 같이 시작할 분!", ["클랜대전", "스크림"], ["voice", "twice"], 5, 5),
  RL("rc3", "gld", "GLD", "Golden Hour", ["오버워치 2", "발로란트"], "골드부터 차근차근 · 주말 친목 클랜 Golden Hour", ["친목", "내전"], [], null, 9, ["메이플스토리", "로스트아크"]),
  RL("rc4", "nxs", "NXS", "Nexus Rift", ["리그 오브 레전드", "발로란트"], "롤 · 발로 5인 큐 같이 돌릴 클랜원 구합니다", ["내전", "친목"], ["adult"], 20, 14),
  RL("rc5", "ovc", "OVC", "Overclock Academy", ["오버워치 2"], "Overclock Academy · 프로 지망생 클랜원 상시 모집", ["대회", "스크림", "클랜대전"], ["voice", "twice"], null, 30),
  RL("rc6", "moon", "MOON", "Moonlight", ["오버워치 2"], "야간 클랜 Moonlight · 일본·한국 섞인 스크림 클랜", ["스크림", "친목"], ["voice", "adult"], 3, 40),
  RL("rc7", "stl", "STL", "Starlight Busan", ["오버워치 2"], "처음 클랜대전 해보는 분 환영 · Starlight Busan", ["클랜대전", "친목"], [], 25, 52),
];
mockRecruitList[5].servers = ["ASIA"];
// 운영자가 대신 올린 글 (lftall-api #112) — 상세는 admin-managed.ts 의 mockManagedRecruit
mockRecruitList.splice(1, 0, {
  ...RL("mr1", "mc1", "NVS", "Nova Squad", ["발로란트", "오버워치 2"], "발로란트 · 오버워치 같이 할 클랜원 상시 모집", ["내전", "친목"], ["voice"], null, 4),
  managed: true,
});

/** 모집 상세 — GET /api/recruits/{id} · owner: 보는 사람이 그 클랜 클랜장·운영진 */
export interface RecruitDetail extends RecruitListItem {
  verified: boolean;
  members: number;
  founded: string;
  /** record = 클랜대전 전적 (화면에서 "18승 7패"). 대신 만든 클랜 팀은 league null · 0승 0패 */
  teams: { game: string; server: string; record: { w: number; l: number }; league: string | null; logo: string }[];
  body: string;
  /** 사진 0~5장, 올린 순서 (첫 장 = 대표). 없으면 [] — 상세에 사진 칸 자체를 그리지 않습니다 */
  images: RecruitImage[];
  /** 옛 필드 — 첫 사진. images 로 옮기면 지워요 */
  imageUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  views: number;
  owner: boolean;
  /** owner 일 때 받은 가입 신청 수 */
  joinCount?: number;
  /** 보는 사람이 이미 신청했는지 */
  myRequestPending: boolean;
  /** 대신 올린 글만 — 클랜이 올린 원문 (https) */
  sourceUrl?: string;
  /** 대신 올린 글만 — "가입하러 가기" 주소. 사이트 안 가입 신청은 409 EXTERNAL_JOIN_ONLY */
  externalJoinUrl?: string;
}

export function mockRecruitDetail(id: string, asOwner = false): RecruitDetail | null {
  const base = mockRecruitList.find((r) => r.recruitId === id);
  // 대신 올린 글은 admin-managed.ts 의 mockManagedRecruit 가 만들어요
  if (!base || base.managed) return null;
  return {
    ...base,
    verified: true,
    members: 38,
    founded: "2023",
    teams: base.games.map((g, i) => ({
      game: g,
      server: base.servers[0] ?? "KR",
      record: i === 0 ? { w: 18, l: 7 } : { w: 1, l: 1 },
      league: i === 0 ? "마스터 리그" : "배치 중",
      logo: g === "발로란트" ? "/games/valorant.svg" : g === "리그 오브 레전드" ? "/games/lol.png" : "/games/ow2.png",
    })),
    body: "매주 화·목 저녁 정기 내전을 하고, 주말에는 클랜대전에 나가요.\n\n실력보다 꾸준히 같이 할 분을 찾아요. 처음 클랜 생활하는 분도 환영해요.",
    // rc1 만 사진 3장 (가로 · 가로 · 납작한 띠) — 여러 장 보기 확인용
    images:
      id === "rc1"
        ? [
            { url: "/banners/hero-1.png", width: 1200, height: 900 },
            { url: "/banners/hero-2.png", width: 1200, height: 900 },
            { url: "/banners/band-sponsor-m.png", width: 900, height: 300 },
          ]
        : [],
    views: 312,
    owner: asOwner,
    joinCount: asOwner ? 4 : undefined,
    myRequestPending: false,
  };
}

/** 클랜 관리 · 모집 글 탭 — GET /api/clans/{id}/recruits?status=ALL */
export interface MyRecruitRow {
  recruitId: string;
  title: string;
  status: RecruitStatus;
  closesAt: string | null;
  joinCount: number;
  views: number;
  /** 게시 · 저장 · 마감 시각 (ISO) */
  at: string;
}

export const mockMyRecruits: MyRecruitRow[] = [
  { recruitId: "rc1", title: "부산 종합 클랜 Busan Barrier에서 함께할 클랜원 모집", status: "OPEN", closesAt: daysFrom(12), joinCount: 4, views: 312, at: hoursAgo(50) },
  { recruitId: "rc8", title: "발로란트 팀 첫 시즌 함께할 클랜원 (초안)", status: "DRAFT", closesAt: null, joinCount: 0, views: 0, at: hoursAgo(20) },
  { recruitId: "rc9", title: "여름 시즌 클랜원 모집", status: "CLOSED", closesAt: null, joinCount: 0, views: 980, at: hoursAgo(24 * 67) },
];
