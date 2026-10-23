// 게임별 소개 페이지 /games/[slug] 문구 (8-11 검색 키워드, #83)
// 검색어("오버워치 2 클랜" · "옵치 클랜" · "발로 클랜" · "롤 클랜" 등)가 제목 · 설명 · 소제목 · 본문에 실제로 보이게 씁니다.
// <meta name="keywords"> 는 구글 · 네이버가 순위에 거의 안 써서, 이 문구가 화면에 나오는 게 핵심이에요.
// 게임을 추가할 때는 games.ts 와 여기 둘을 같이 늘립니다.
import type { GameTitle } from "./types";

export interface GamePage {
  /** 주소 /games/{slug} */
  slug: string;
  game: GameTitle;
  /** 검색에 자주 쓰는 다른 이름 (옵치 · 발로 · 롤 · 영문) */
  aliases: string[];
  /** 브라우저 탭 · 검색 결과 제목 */
  title: string;
  /** 검색 결과 설명 (120자 안쪽) */
  description: string;
  /** 화면 큰 제목 */
  heading: string;
  /** 제목 아래 소개 문단 */
  intro: string[];
}

export const GAME_PAGES: GamePage[] = [
  {
    slug: "overwatch",
    game: "오버워치 2",
    aliases: ["옵치", "오버워치", "Overwatch 2"],
    title: "오버워치 2 클랜 · 프로팀 선수 모집 (옵치 클랜) · LFTALL",
    description:
      "오버워치 2(옵치) 클랜원 모집 · 클랜 찾기, 프로팀 · 아마추어 팀 선수 구인공고를 한곳에서. 탱커 · 딜러 · 힐러 포지션과 티어로 찾고 무료로 지원하세요.",
    heading: "오버워치 2 클랜 · 프로팀 선수 모집",
    intro: [
      "옵치 클랜을 찾거나 클랜원을 모집하고 싶다면 여기서 시작하세요. 탱커 · 딜러 · 힐러 포지션과 티어로 나에게 맞는 오버워치 2 클랜을 찾을 수 있어요.",
      "오버워치 2 프로팀 · 아마추어 팀의 선수 · 코치 · 스태프 구인공고도 모여 있어요. 프로필을 올려 두면 구단이 먼저 연락할 수 있어요. 모든 기능은 무료예요.",
    ],
  },
  {
    slug: "valorant",
    game: "발로란트",
    aliases: ["발로", "VALORANT"],
    title: "발로란트 클랜 · 팀 선수 모집 (발로 클랜) · LFTALL",
    description:
      "발로란트(발로) 클랜원 모집 · 클랜 찾기, 프로팀 · 아마추어 팀 선수 구인공고를 한곳에서. 타격대 · 척후대 · 감시자 · 전략가와 티어로 찾고 무료로 지원하세요.",
    heading: "발로란트 클랜 · 팀 선수 모집",
    intro: [
      "발로 클랜을 찾거나 클랜원을 모집하고 싶다면 여기서 시작하세요. 타격대 · 척후대 · 감시자 · 전략가 역할과 티어로 나에게 맞는 발로란트 클랜을 찾을 수 있어요.",
      "발로란트 프로팀 · 아마추어 팀의 선수 · 코치 · 스태프 구인공고도 모여 있어요. 프로필을 올려 두면 구단이 먼저 연락할 수 있어요. 모든 기능은 무료예요.",
    ],
  },
  {
    slug: "lol",
    game: "리그 오브 레전드",
    aliases: ["롤", "리그오브레전드", "LoL"],
    title: "롤 클랜 · 리그 오브 레전드 팀 선수 모집 · LFTALL",
    description:
      "리그 오브 레전드(롤) 클랜원 모집 · 클랜 찾기, 프로팀 · 아마추어 팀 선수 구인공고를 한곳에서. 탑 · 정글 · 미드 · 원딜 · 서포터와 티어로 찾고 무료로 지원하세요.",
    heading: "롤 클랜 · 리그 오브 레전드 팀 선수 모집",
    intro: [
      "롤 클랜을 찾거나 클랜원을 모집하고 싶다면 여기서 시작하세요. 탑 · 정글 · 미드 · 원딜 · 서포터 라인과 티어로 나에게 맞는 리그오브레전드 클랜을 찾을 수 있어요.",
      "리그 오브 레전드 프로팀 · 아마추어 팀의 선수 · 코치 · 스태프 구인공고도 모여 있어요. 프로필을 올려 두면 구단이 먼저 연락할 수 있어요. 모든 기능은 무료예요.",
    ],
  },
];

export const gamePageOf = (slug: string) => GAME_PAGES.find((p) => p.slug === slug);
/** 게임 이름 → /games/{slug} (게임 배지 · 링크용) */
export const gamePagePath = (game: GameTitle) => {
  const p = GAME_PAGES.find((x) => x.game === game);
  return p ? `/games/${p.slug}` : "/";
};
