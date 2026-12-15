import { PlayerProfile } from "./types";

// GET /api/players/{id} 목업. USE_MOCK 일 때 선수 프로필이 이 값을 씁니다.
export const mockPlayer: PlayerProfile = {
  playerId: "pl-204",
  clan: { clanId: "c1", tag: "BSB", name: "Busan Barrier", role: "STAFF" },
  nickname: "Haewol",
  realName: "김해월",
  birthYear: 2004,
  gameTitle: "오버워치 2",
  roles: ["PLAYER", "STAFF"],
  position: "탱커",
  currentTier: "그랜드마스터",
  tierDivision: "4",
  subTiers: [{ position: "딜러", tier: "마스터", division: "2" }],
  peakTier: "톱 500 (2025 시즌 3)",
  staffPosition: "코치",
  staffCareer: "1년 이상",
  staffNote: "2군 라인전 코칭 · 밴픽 리뷰",
  picks: "라인하르트 · 시그마 · 자리야",
  level: "PRO",
  region: "한국",
  career: "3년",
  bio: "OWCS Korea 오픈 디비전 본선 2회 진출. 라인전 주도권을 잡는 공격적인 메인탱커이고, 궁극기 사이클을 팀 콜에 맞춰 조정하는 걸 강점으로 생각합니다.",
  // 영어 화면(/en/players/...)에서 보일 AI 번역본 목업 (#194). 닉네임 · 팀 이름은 번역하지 않아요
  translation: {
    lang: "en",
    machine: true,
    fields: {
      bio: "Reached the OWCS Korea Open Division playoffs twice. An aggressive main tank who takes control of the lane phase, and my strength is adjusting the ultimate cycle to the team's calls.",
      staffNote: "Second-team lane-phase coaching · draft reviews",
    },
  },
  discord: "haewol#2041",
  openToOffers: true,
  views: 842,
  updatedAt: "2026-09-06",
  teamHistory: [
    { teamName: "Overclock Seoul", period: "2025.03 – 현재", role: "코치", note: "2군 라인전 코칭 · 밴픽 리뷰", current: true },
    { teamName: "Nightfall Gaming", period: "2024.05 – 2025.02", role: "선수", note: "2군 로스터 · 스크림 주전" },
    { teamName: "Busan Barrier", period: "2023.08 – 2024.04", role: "선수", note: "아마추어 클럽 · 오프탱" },
  ],
  awards: [
    { year: "2026", event: "OWCS Korea 오픈 디비전 시즌 2", team: "Overclock Seoul", result: "본선 8강", highlight: true },
    { year: "2025", event: "OWCS Korea 오픈 디비전 시즌 3", team: "Overclock Seoul", result: "본선 16강" },
    { year: "2025", event: "오버워치 톱 500", team: "개인", result: "시즌 3 · 142위", highlight: true },
    { year: "2024", event: "OW 클럽 챌린지 윈터", team: "Nightfall Gaming", result: "준우승", highlight: true },
    { year: "2023", event: "아마추어 오픈컵 부산", team: "Busan Barrier", result: "4강" },
  ],
  links: [
    { kind: "YouTube", label: "2026 오픈 디비전 하이라이트 (4분)" },
    { kind: "Twitch", label: "스크림 VOD — 라인전 위주 클립 모음" },
  ],
};

/** GET /api/players/{id}/matches 목업 */
export const mockPlayerMatches = [
  { postingId: "p1", title: "오버워치 2 로스터 메인탱커 영입", meta: "T1 Overwatch · 정규 · 서울", deadline: "2026-09-12" },
  { postingId: "p4", title: "아마추어 오프탱 상시 지원 접수", meta: "Busan Barrier · 트라이아웃 · 부산", deadline: undefined },
  { postingId: "p2", title: "OWCS 2군 힐러 트라이아웃", meta: "Zeta Division KR · 트라이아웃 · 경기", deadline: "2026-09-18" },
];

/** 처음 프로필을 만드는 회원 — 영입 제안 받기는 켜짐으로 시작합니다 */
export function emptyPlayerProfile(nickname = ""): PlayerProfile {
  return {
    playerId: "me",
    nickname,
    gameTitle: "all" as unknown as PlayerProfile["gameTitle"],
    roles: ["PLAYER"],
    position: "all",
    currentTier: "all",
    level: "AMATEUR",
    region: "all",
    teamHistory: [],
    awards: [],
    links: [],
    openToOffers: true,
    views: 0,
    updatedAt: "",
    isNew: true,
  };
}
