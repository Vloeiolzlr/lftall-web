// 게임별 설정 — 클랜 팀 · 클랜대전 · 대전 게시판이 같은 값을 씁니다.
// 게임을 추가할 때는 여기 한 곳만 늘리면 됩니다 (로고는 public/games/).
import { GameTitle } from "./types";

export interface GameConfig {
  logo: string;
  positions: string[];
  /** 낮은 → 높은 순 */
  tiers: string[];
  /** 클랜 모집 최소 티어 기본값 */
  defaultMinTier: string;
}

export const GAME_CONFIG: Record<GameTitle, GameConfig> = {
  "오버워치 2": {
    logo: "/games/ow2.png",
    positions: ["탱커", "딜러", "힐러"],
    tiers: ["골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챔피언"],
    defaultMinTier: "다이아몬드",
  },
  발로란트: {
    logo: "/games/valorant.svg",
    positions: ["타격대", "척후대", "감시자", "전략가"],
    tiers: ["골드", "플래티넘", "다이아몬드", "초월자", "불멸", "레디언트"],
    defaultMinTier: "다이아몬드",
  },
  "리그 오브 레전드": {
    logo: "/games/lol.png",
    positions: ["탑", "정글", "미드", "원딜", "서포터"],
    tiers: ["골드", "플래티넘", "에메랄드", "다이아몬드", "마스터", "그랜드마스터", "챌린저"],
    defaultMinTier: "다이아몬드",
  },
};

export const GAME_LIST = Object.keys(GAME_CONFIG) as GameTitle[];
export const gameLogo = (g: GameTitle) => GAME_CONFIG[g].logo;
/** 티어 a 가 b 이상인지 (같은 게임 안에서) */
export const tierAtLeast = (g: GameTitle, a: string, b: string) => GAME_CONFIG[g].tiers.indexOf(a) >= GAME_CONFIG[g].tiers.indexOf(b);
