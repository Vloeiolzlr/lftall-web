// 기획서(드래프트보드 스펙 v0.1) 데이터 모델 + 프로/아마추어 카테고리(level).
import type { Translation } from "./translation";
export type OrgRole = "ORG";
export type PlayerRole = "PLAYER";
/** 대회 주최자 (lftall-api #142) — 선수 프로필 · 구단 없이 대회 게시판에 "주최자 등록" 글을 올림 */
export type HostRole = "HOST";
export type UserRole = OrgRole | PlayerRole | HostRole | "ADMIN";

export type GameTitle = "오버워치 2" | "발로란트" | "리그 오브 레전드";

/** 랭크 서버 코드 (lftall-api #187) — 발로란트 KR · AP, 롤 KR · OTHER. 화면 이름은 players.ts › RANK_SERVER_NAME */
export type RankServer = "KR" | "AP" | "OTHER";

/** 게임 캐릭터 (영웅 · 요원 · 챔피언) — GET /api/characters?game= 한 개 (lftall-api #163).
 *  id 는 영어 소문자 ("kiriko", "kay-o"), 영어 화면은 nameEn. deleted 는 관리자 목록에서만 */
export interface GameCharacter {
  id: string;
  name: string;
  nameEn: string;
  deleted?: boolean;
}
export type PostingLevel = "PRO" | "AMATEUR";
/** 인게임 선수 공고와 스태프(감독·코치·분석가·매니저) 공고를 구분합니다. */
export type PostingKind = "PLAYER" | "STAFF";
export type EmploymentType = "정규" | "계약" | "트라이아웃" | "기타";
export type PostingStatus = "OPEN" | "CLOSED";

export interface Organization {
  orgId: string;
  name: string;
  gameTitles: string[];
  region: string;
  logoUrl?: string;
  verified: boolean;
  /* 상세 화면용 — 없으면 해당 줄을 렌더하지 않습니다 */
  founded?: string;
  roster?: string;
  titles?: string;
  /** 지원 문의 채널 */
  discord?: string;
  email?: string;
  /** 운영자가 대신 만든 미가입 구단 (lftall-api #110) — 아니면 빠짐. 연락처 없이 공개 링크만, 인증 표시 없음 */
  managed?: boolean;
}

/** 소속 이력 한 줄 */
export interface TeamHistoryEntry {
  teamName: string;
  period: string;
  /** 그 팀에서의 역할 — 선수 · 감독 · 코치 · 분석가 · 매니저 */
  role?: string;
  note?: string;
  /** 현 소속이면 true */
  current?: boolean;
}

/** 주요 성적 — e스포츠에서는 "수상 경력"보다 진출 라운드·순위까지 담는 이 표현을 씁니다 */
export interface PlayerAward {
  year: string;
  event: string;
  team: string;
  /** 예: "본선 8강", "준우승", "시즌 3 · 142위" */
  result: string;
  /** 입상·톱500 등 강조할 성과 */
  highlight?: boolean;
}

export interface PlayerLink {
  kind: string; // YouTube · Twitch · X 등
  label: string;
  url?: string;
}

export interface PlayerProfile {
  playerId: string;
  nickname: string;
  realName?: string;
  birthYear?: number;
  gameTitle: GameTitle;
  /** 선수로 뛰다 코치를 맡는 경우가 있어 중복 선택입니다 (기본 ["PLAYER"]) */
  roles?: PostingKind[];
  position: string;
  /** 가능 포지션 — 발로란트 · 롤만 (예: "전략가 · 척후대"). " · " 로 이어진 글자, 주 포지션은 빠져 있어요. 없으면 빠짐 (lftall-api #128) */
  subPositions?: string;
  /** 주 포지션 티어 이름 (예: "그랜드마스터") */
  currentTier: string;
  /** 주 포지션 티어 단계 (오버워치 5→1 · 발로란트 1→3 · 롤 4→1). 최상위 티어 등 단계가 없으면 비움 */
  tierDivision?: string;
  /** 다른 포지션 티어 — 오버워치처럼 포지션별 랭크가 있는 게임만 (선택) */
  subTiers?: { position: string; tier: string; division?: string }[];
  /** 랭크 점수 — 발로란트 불멸 · 레디언트(RR) · 롤 마스터 이상(LP)만, 0~9999. 없으면 빠짐 (lftall-api #187) */
  rankPoints?: number;
  /** 랭크 서버 — 발로란트 KR · AP, 롤 KR · OTHER, 오버워치는 없음. 활동 지역(region)과 따로예요 (lftall-api #187) */
  rankServer?: RankServer;
  /** roles 에 STAFF 가 있을 때 — 티어 대신 경력으로 평가됩니다 */
  staffPosition?: string;
  staffCareer?: string;
  staffNote?: string;
  /** 예전 표시용 "키리코 · 아나" — 화면은 characters 를 씀 (lftall-api #163) */
  picks?: string;
  /** 주요 챔피언 · 요원 · 영웅 — 게임 목록에서 최대 3개 고른 것 (lftall-api #163, 없으면 []) */
  characters?: GameCharacter[];
  peakTier?: string;
  level: PostingLevel;
  region: string;
  career?: string;
  bio?: string;
  teamHistory: TeamHistoryEntry[];
  awards: PlayerAward[];
  links: PlayerLink[];
  avatarUrl?: string;
  highlightThumbUrl?: string;
  /** 끄면 선수 찾기 목록에서 숨겨지고 연락 채널도 가려집니다. 새 프로필은 켜짐으로 시작합니다 */
  openToOffers: boolean;
  discord?: string;
  views: number;
  updatedAt: string;
  /** 아직 한 번도 저장하지 않은 프로필 — GET /api/players/me 가 404 면 화면이 빈 프로필로 채웁니다.
   *  선수 찾기 노출은 필수 항목(게임·포지션/직무·티어·지역)을 채워 저장한 뒤부터입니다 (서버 규칙). */
  isNew?: boolean;
  /** 소속 클랜 (대표 게임 기준 1개) — 프로필 머리말에 "[BSB] Busan Barrier · 운영진" 으로 표시 */
  clan?: { clanId: string; tag: string; name: string; role: "LEADER" | "STAFF" | "MEMBER" };
  /** 운영자가 본인 허락을 받고 대신 등록한 프로필 (lftall-api #126) — 계정이 없어 지원 · 클랜 가입 · 알림은 없어요. 아니면 빠짐 */
  managed?: boolean;
  /** managed 만: 운영자가 넣은 연락처 (디스코드 아이디 · 오픈채팅 링크 등). 로그인한 사람에게만 내려와요 (discord 와 같은 규칙) */
  contact?: string;
  /** ?lang=en 이고 AI 번역이 있을 때만 — bio · staffNote (#194, lftall-api #199) */
  translation?: Translation;
}

export interface JobPosting {
  postingId: string;
  org: Pick<Organization, "orgId" | "name" | "logoUrl" | "verified" | "managed">;
  title: string;
  gameTitle: GameTitle;
  /** 없으면 "PLAYER" 로 취급합니다 */
  kind?: PostingKind;
  /** 선수는 포지션, 스태프는 직무 — positions 의 첫 번째 (예전 화면용) */
  position: string;
  /** 모집 포지션 · 직무 전부 (lftall-api #121). 없으면 [position] 으로 취급합니다 */
  positions?: string[];
  /** 선수는 요구 티어, 스태프는 요구 경력 */
  requiredTier?: string;
  employmentType: EmploymentType;
  /** 고용 형태가 "기타" 일 때 직접 쓴 내용 (lftall-api #132, 200자). 카드 · 배지는 "기타" 만, 상세에서 보여줍니다 */
  employmentDetail?: string;
  level: PostingLevel;
  region: string;
  description: string;
  status: PostingStatus;
  deadline?: string; // ISO date, 상시모집이면 undefined
  createdAt: string; // ISO date
  /** ?lang=en 이고 AI 번역이 있을 때만 — 목록은 title · employmentDetail · description, 상세는 sections.* 까지 (#194, lftall-api #199) */
  translation?: Translation;
}

/** 상세 설명 블록 — 문단 · 목록 · 이미지 세 가지 */
export interface PostingSection {
  heading: string;
  kind?: "text" | "list" | "image";
  /** kind 가 없으면 items → 목록, body → 문단으로 추론합니다 */
  items?: string[];
  body?: string;
  /** kind: "image" — 업로드된 이미지 URL과 캡션 */
  imageUrl?: string;
  caption?: string;
}

/** 지원서 질문 종류 — 짧은 답 · 긴 글 · 하나 고르기 · 여러 개 고르기 · 날짜 · 이미지 파일 (lftall-api #102) */
export type ApplyQuestionType = "SHORT" | "LONG" | "CHOICE" | "MULTI" | "DATE" | "FILE";

/** 공고 지원서 질문 하나 — 구단이 공고마다 만들어요 (최대 30개, 휴대폰 번호는 못 물어요) */
export interface ApplyQuestion {
  /** 새 질문은 빈 값으로 보내면 서버가 만들어요 */
  id: string;
  type: ApplyQuestionType;
  /** 100자 */
  title: string;
  /** 설명 300자 */
  help?: string;
  required: boolean;
  /** CHOICE · MULTI 만 — 1~20개, 각 100자 */
  options?: string[];
  /** CHOICE · MULTI 만 — "기타" 칸 (선택지에 없는 답을 직접 씀) */
  allowOther?: boolean;
  /** FILE 만 — 1~5개 (이미지 PNG · JPG · WEBP, 10MB) */
  maxFiles?: number;
}

/** 지원할 때 낸 답 — 종류 · 제목은 그때 질문의 사본이라 구단이 질문을 바꿔도 그대로예요.
 *  SHORT · LONG · CHOICE · DATE 는 value, MULTI 는 values(고른 것), FILE 은 values(파일 주소) */
export interface ApplyAnswer {
  questionId: string;
  type: ApplyQuestionType;
  title: string;
  value?: string;
  values?: string[];
}

/** GET /api/postings/{id} 응답 — 목록 항목 + 상세 전용 필드 */
export interface JobPostingDetail extends JobPosting {
  org: Organization;
  sections: PostingSection[];
  views: number;
  /** 지원서 질문 — 없으면 빈 배열 (지원은 메시지만) */
  questions?: ApplyQuestion[];
  /** 같은 구단의 다른 공고 (서버가 함께 내려주지 않으면 별도 조회) */
  otherPostings?: Pick<JobPosting, "postingId" | "title" | "position" | "positions" | "employmentType" | "deadline" | "status">[];
  /** 대신 올린 공고(org.managed)만 — 팀이 올린 원문 (X · 디스코드 글) */
  sourceUrl?: string;
  /** 대신 올린 공고(org.managed)만 — "지원하러 가기" 주소 (https · mailto). 있으면 사이트 안 지원은 409 EXTERNAL_APPLY_ONLY */
  externalApplyUrl?: string;
  /** 구단이 영어 번역을 켠 공고 — 켜면 해외 선수가 /en 에서 영어로 봐요 (#194, lftall-api #199) */
  translateEn?: boolean;
}

/** 선수 찾기 목록 카드 (GET /api/players) — 프로필 전체가 아니라 목록용 요약입니다 */
export interface PlayerSummary {
  playerId: string;
  nickname: string;
  /** 인게임 선수 / 코칭스태프 — 목록의 두 축입니다 */
  kind: PostingKind;
  level: PostingLevel;
  gameTitle: GameTitle;
  /** kind 가 STAFF 면 직무(감독·코치…) */
  position: string;
  /** 가능 포지션 "전략가 · 척후대" — 선수 줄만, 없으면 빠짐 (lftall-api #128) */
  subPositions?: string;
  /** kind 가 STAFF 면 경력 표기("경력 3년") */
  tier: string;
  /** 랭크 점수 · 서버 — 선수 줄만, 없으면 빠짐 (lftall-api #187) */
  rankPoints?: number;
  rankServer?: RankServer;
  region: string;
  career: string;
  /** 주요 챔피언 · 요원 · 영웅 / 스태프는 주요 업무 (선택) */
  picks?: string;
  /** 주요 챔피언 · 요원 · 영웅 칩 — 선수 줄만 (lftall-api #163) */
  characters?: GameCharacter[];
  openToOffers: boolean;
  /** 프로필 사진 — 없으면 게임 로고 (lftall-api #92) */
  avatarUrl?: string;
  /** 운영자가 대신 등록한 프로필 (lftall-api #126) — 화면엔 배지 없음 */
  managed?: boolean;
}

/** 구단 프로필 (GET /api/orgs/{id}) */
export interface OrgProfile {
  orgId: string;
  name: string;
  verified: boolean;
  level: PostingLevel;
  gameTitle: GameTitle;
  /** 종목 전부 (#105, lftall-api 추가 예정) — 없으면 [gameTitle] 로 취급합니다 */
  gameTitles?: string[];
  /** 활동 지역 — KR · ASIA · NA · EU */
  region: string;
  founded: string;
  /** 소속 리그 — TIER1 · TIER2 · AMATEUR */
  league: string;
  rosterSize: number;
  staffSize: number;
  intro: string;
  /** 비로그인 응답에서는 제외됩니다 */
  discord?: string;
  email?: string;
  logoUrl?: string;
  sections: OrgSection[];
  links: { kind: string; label: string; url?: string }[];
  /** 운영자가 대신 만든 미가입 구단 (lftall-api #110) — 아니면 빠짐 */
  managed?: boolean;
  /** ?lang=en 이고 AI 번역이 있을 때만 — intro · sections.* (번역 켠 공고가 있는 구단만, #194) */
  translation?: Translation;
}

/** 구단 소개 블록 — items 가 있으면 목록, 없으면 body 문단 */
export interface OrgSection {
  heading: string;
  body?: string;
  items?: string[];
}
