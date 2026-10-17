// 사이트 주소 · 검색 노출 공통 값 (8-7 SEO, #54)
// 공유 미리보기 · sitemap · canonical 의 절대 주소를 만들 때 씁니다.
// 비워 두면 운영 주소 https://lftall.com — 로컬에서도 미리보기 주소는 운영 주소로 나가요.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://lftall.com").replace(/\/$/, "");

export const SITE_NAME = "LFTALL";
export const SITE_TITLE = "LFTALL — e스포츠 선수 · 구단 · 클랜 매칭";
export const SITE_DESCRIPTION =
  "게임 · 포지션 · 티어로 선수와 구단, 클랜을 잇는 e스포츠 구인구직 플랫폼. 구인공고 · 선수 찾기 · 클랜원 모집 · 클랜대전까지 한곳에서.";
