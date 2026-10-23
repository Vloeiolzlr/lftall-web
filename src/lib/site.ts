// 사이트 주소 · 검색 노출 공통 값 (8-7 SEO, #54)
// 공유 미리보기 · sitemap · canonical 의 절대 주소를 만들 때 씁니다.
// 비워 두면 운영 주소 https://lftall.com — 로컬에서도 미리보기 주소는 운영 주소로 나가요.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://lftall.com").replace(/\/$/, "");

export const SITE_NAME = "LFTALL";
export const SITE_TITLE = "LFTALL — e스포츠 선수 · 구단 · 클랜 매칭";
export const SITE_DESCRIPTION =
  "오버워치 2 · 발로란트 · 리그 오브 레전드 선수와 구단, 클랜을 잇는 e스포츠 구인구직 플랫폼. 프로팀 구인공고 · 선수 찾기 · 옵치 · 발로 · 롤 클랜원 모집 · 클랜대전까지 한곳에서.";
// <meta name="keywords"> — 구글 · 네이버는 순위에 거의 안 쓰지만 넣어 두면 손해는 없어요.
// 실제로 효과가 있는 건 제목 · 설명 · 본문 문구 (게임별 페이지 lib/game-pages.ts, 8-11 #83)
export const SITE_KEYWORDS = [
  "e스포츠 구인구직",
  "오버워치 2 클랜",
  "옵치 클랜",
  "오버워치 2 프로",
  "발로란트 클랜",
  "발로 클랜",
  "리그오브레전드 클랜",
  "롤 클랜",
  "클랜원 모집",
  "프로팀 선수 모집",
];

// 사이트 정보 구조화 데이터 · 소개 페이지 · llms.txt 가 같이 써요 (8-8 AEO)
export const CONTACT_EMAIL = "contact@lftall.com";
/** 공식 디스코드 — 만료 없는 초대 링크 */
export const DISCORD_INVITE_URL = "https://discord.gg/XUyst2y3MB";
export const GAMES = ["오버워치 2", "발로란트", "리그 오브 레전드"] as const;
