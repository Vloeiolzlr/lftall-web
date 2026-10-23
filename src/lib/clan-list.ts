// 클랜 찾기 — 인증 클랜 목록 · 리그 계산 · 목업
// 실서비스: GET /api/clans?game=&server=&league=&recruiting=&q=&sort=
// 운영자가 대신 만든 미가입 클랜(managed, lftall-api #112)도 섞여 와요 — 레이팅 0 · 리그 null · 전적 없음

export type ListGame = "오버워치 2" | "발로란트" | "리그 오브 레전드";
export type ListServer = "KR" | "ASIA" | "NA";
export type ListSort = "rating" | "active" | "members";

export const LIST_GAMES: ListGame[] = ["오버워치 2", "발로란트", "리그 오브 레전드"];
export const LIST_SERVERS: ListServer[] = ["KR", "ASIA", "NA"];
export const GAME_LOGO: Record<ListGame, string> = {
  "오버워치 2": "/games/ow2.png",
  발로란트: "/games/valorant.svg",
  "리그 오브 레전드": "/games/lol.png",
};

/** 게임별 리그 — [이름, 최소 레이팅] 낮은 → 높은 순 (클랜대전과 같은 값) */
export const LIST_LEAGUES: Record<ListGame, [string, number][]> = {
  "오버워치 2": [["골드", 0], ["플래티넘", 600], ["에메랄드", 800], ["다이아몬드", 1000], ["마스터", 1200], ["그랜드마스터", 1400], ["챔피언", 1600]],
  발로란트: [["골드", 0], ["플래티넘", 800], ["다이아몬드", 1000], ["초월자", 1200], ["불멸", 1400], ["레디언트", 1600]],
  "리그 오브 레전드": [["골드", 0], ["플래티넘", 600], ["에메랄드", 800], ["다이아몬드", 1000], ["마스터", 1200], ["그랜드마스터", 1400], ["챌린저", 1600]],
};
export const leagueOf = (g: ListGame, r: number) => LIST_LEAGUES[g].reduce((n, [name, min]) => (r >= min ? name : n), LIST_LEAGUES[g][0][0]);

export interface ListTeam {
  game: ListGame;
  server: ListServer;
  rating: number;
  wins: number;
  losses: number;
  /** 모집 중인 포지션 — 없으면 모집 안 함 */
  want: string[] | null;
  /** 배치 5경기 전 */
  placing: boolean;
  /** 배정된 리그 — 배치 때 정해지고 승강전으로만 바뀝니다 (레이팅은 리그 안 순위용). 대신 만든 클랜 팀은 null */
  league: string | null;
}

/** 승격 도전 · 강등권이 붙는 최소 팀 수 */
export const ZONE_MIN_TEAMS = 10;

export interface ListClan {
  clanId: string;
  tag: string;
  name: string;
  intro: string;
  members: number;
  /** 마지막 활동 후 지난 시간 */
  activeHours: number;
  teams: ListTeam[];
  /** 운영자가 대신 만든 미가입 클랜 — "운영자 등록" 배지, 클랜원 · 레이팅 · 리그 없음 */
  managed?: boolean;
  /** 클랜 로고 (lftall-api #118) — 없으면 빠짐, 화면은 태그 글자 */
  logoUrl?: string;
}

export const activeAgo = (h: number) => (h < 1 ? "방금 활동" : h < 24 ? `${h}시간 전 활동` : `${Math.floor(h / 24)}일 전 활동`);

const T = (game: ListGame, server: ListServer, rating: number, wins: number, losses: number, want: string[] | null = null, placing = false, league?: string): ListTeam => ({
  game, server, rating, wins, losses, want, placing, league: league ?? leagueOf(game, rating),
});
const C = (tag: string, name: string, intro: string, members: number, activeHours: number, teams: ListTeam[]): ListClan => ({
  clanId: tag.toLowerCase(), tag, name, intro, members, activeHours, teams,
});

export const mockClanList: ListClan[] = [
  C("BSB", "Busan Barrier", "매주 화·목 정기 내전, 다이아 이상 환영. 부산 지역 대회 꾸준히 나가요.", 38, 2, [T("오버워치 2", "KR", 1284, 18, 7, ["탱커", "힐러"]), T("발로란트", "KR", 1012, 1, 1, ["감시자"], true)]),
  C("SLD", "Seoul Lions", "서울 오버워치 클랜. 이번 시즌부터 발로란트 팀도 꾸려요.", 61, 1, [T("오버워치 2", "KR", 1312, 22, 10), T("발로란트", "KR", 1000, 0, 0, ["타격대", "전략가"], true)]),
  C("MOON", "Moonlight", "일본·한국 섞인 야간 클랜, 주말 스크림 위주.", 54, 5, [T("오버워치 2", "ASIA", 1301, 20, 6, ["딜러"])]),
  C("PSN", "Pusan Storm", "부산 더비 상시 환영. 대회보다 꾸준한 매치 위주로 해요.", 18, 20, [T("오버워치 2", "KR", 1266, 15, 9)]),
  C("OVC", "Overclock Academy", "Overclock Seoul 2군 아카데미 클랜. 프로 지망생 육성.", 21, 3, [T("오버워치 2", "KR", 1402, 28, 5, ["힐러"])]),
  C("CRW", "Crown Seoul", "챔피언 리그 상위권. 스크림 상대 상시 모집해요.", 30, 8, [T("오버워치 2", "KR", 1640, 40, 4)]),
  C("DGN", "Daegu Nights", "대구 지역 야간 클랜. 다이아 리그 상위권 목표!", 12, 30, [T("오버워치 2", "KR", 1188, 9, 11, ["탱커"])]),
  C("RDX", "Radiant X", "발로란트 전문 클랜. 레디언트 목표로 맵 연습 꾸준히.", 18, 4, [T("발로란트", "KR", 1088, 8, 3, ["척후대"])]),
  C("ACE", "Ace Clutch", "발로란트 초월자 이상, 주 3회 연습. 클러치 장인 환영.", 21, 6, [T("발로란트", "KR", 1250, 11, 2)]),
  C("SPK", "Spike Rush", "직장인 위주 발로란트 클랜, 평일 밤 10시 정기 매치.", 14, 12, [T("발로란트", "KR", 1040, 6, 4, ["감시자"])]),
  C("NXS", "Nexus Rift", "롤 클랜. 다이아 이상 5인 큐 · 주말 내전.", 26, 9, [T("리그 오브 레전드", "KR", 1180, 7, 5, ["정글", "서포터"]), T("발로란트", "KR", 980, 2, 4)]),
  C("PNC", "Pacific Night Crew", "북미 서버에서 활동하는 한국인 클랜이에요.", 16, 48, [T("오버워치 2", "NA", 1220, 10, 8, ["딜러"])]),
  C("MPL", "Maple Squad", "에메랄드 리그에서 다이아 승급 목표! 평일 저녁 정기전.", 13, 5, [T("오버워치 2", "KR", 905, 8, 6, ["힐러"])]),
  C("STL", "Starlight Busan", "플래티넘 · 에메랄드 위주 친목 클랜이에요. 처음 클랜대전 해보는 분 환영.", 19, 14, [T("오버워치 2", "KR", 720, 5, 7, ["탱커", "딜러"])]),
  C("GLD", "Golden Hour", "골드 리그부터 차근차근. 주말 오후 매치 위주.", 11, 26, [T("오버워치 2", "KR", 645, 9, 2, ["딜러"], false, "골드"), T("발로란트", "KR", 640, 2, 3)]),
  C("MSC", "Masterclass", "마스터 리그에서 꾸준히 매치해요.", 12, 3, [T("오버워치 2", "KR", 1390, 10, 6)]),
  C("HRF", "Hanriver Five", "마스터 리그에서 꾸준히 매치해요.", 13, 7, [T("오버워치 2", "KR", 1371, 11, 7)]),
  C("ECP", "Echo Point", "마스터 리그에서 꾸준히 매치해요.", 14, 11, [T("오버워치 2", "KR", 1348, 12, 8)]),
  C("NOK", "Night Owls KR", "마스터 리그에서 꾸준히 매치해요.", 15, 15, [T("오버워치 2", "KR", 1325, 13, 9)]),
  C("TDB", "Tidebreak", "마스터 리그에서 꾸준히 매치해요.", 16, 19, [T("오버워치 2", "KR", 1302, 14, 6)]),
  C("IRW", "Ironwall", "마스터 리그에서 꾸준히 매치해요.", 17, 23, [T("오버워치 2", "KR", 1259, 15, 7)]),
  C("BLR", "Blue Rift", "마스터 리그에서 꾸준히 매치해요.", 18, 27, [T("오버워치 2", "KR", 1238, 16, 8)]),
  C("SSP", "Seoul Sparks", "마스터 리그에서 꾸준히 매치해요.", 19, 31, [T("오버워치 2", "KR", 1209, 17, 9)]),
  C("LNE", "Lane Breakers", "롤 플래 · 에메 5인 큐 클랜. 주중 저녁 내전.", 17, 10, [T("리그 오브 레전드", "KR", 760, 6, 5, ["원딜"])]),
];

// 운영자가 대신 만든 미가입 클랜 (lftall-api #112) — 프로필은 admin-managed.ts 의 mockManagedClanProfile
mockClanList.push({
  clanId: "mc1",
  tag: "NVS",
  name: "Nova Squad",
  intro: "평일 밤 발로란트 내전 · 주말 친목 클랜이에요. 카카오톡 오픈채팅으로 들어와 주세요.",
  members: 0,
  activeHours: 4,
  teams: [
    { game: "발로란트", server: "KR", rating: 0, wins: 0, losses: 0, want: null, placing: false, league: null },
    { game: "오버워치 2", server: "KR", rating: 0, wins: 0, losses: 0, want: null, placing: false, league: null },
  ],
  managed: true,
});
