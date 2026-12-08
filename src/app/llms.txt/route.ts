import { ABOUT_INTRO, ABOUT_SUMMARY, FAQ } from "@/lib/about";
import { GAME_PAGES } from "@/lib/game-pages";
import { CONTACT_EMAIL, DISCORD_INVITE_URL, SITE_URL } from "@/lib/site";

// /llms.txt — AI(ChatGPT · 클로드 · 퍼플렉시티 등)가 사이트를 빨리 이해하도록 쓴 안내 (8-8 AEO, #67)
// 형식: https://llmstxt.org — 제목 · 한 줄 요약 · 설명 · 주요 주소 목록 (마크다운)
// 문구는 src/lib/about.ts 와 같아요. 빌드 때 한 번 만들어 둡니다.
export const dynamic = "force-static";

const PAGES: [string, string, string][] = [
  ["구인공고", "/postings", "오버워치 2 · 발로란트 · 리그 오브 레전드 선수 · 코칭스태프 모집 공고 (게임 · 포지션 · 티어 · 프로/아마추어 필터)"],
  ["선수 찾기", "/players", "팀을 찾는 선수 프로필 목록"],
  ["구단 찾기", "/orgs", "선수를 모집하는 구단 · 팀 목록 (인증 구단 표시)"],
  ["클랜", "/clans", "클랜 목록과 프로필"],
  ["클랜원 모집", "/clans/recruit", "클랜원 모집 글"],
  ["클랜 랭킹", "/clans/ranking", "게임 · 서버별 클랜대전 랭킹"],
  ["서비스 소개 · 자주 묻는 질문", "/about", "LFTALL 소개와 FAQ"],
  ["대회", "/tournaments", "오버워치 2 · 발로란트 · 리그 오브 레전드 등 아마추어 · 대학 · 커뮤니티 대회 정보 (신청 마감 · 상금 · 참가 조건 · 원문 링크)"],
  ["공지사항", "/notices", "점검 · 업데이트 · 정책 변경 소식"],
  // 영어 버전 (L-1~L-4) — 같은 화면을 /en 아래 영어로 (#172)
  ["English version", "/en", "LFTALL in English — the same pages under /en (e.g. /en/postings, /en/players)"],
  // 게임별 소개 페이지 (8-11 #83)
  ...GAME_PAGES.map((p): [string, string, string] => [p.heading, `/games/${p.slug}`, p.description]),
];

export function GET() {
  const body = [
    "# LFTALL",
    "",
    `> ${ABOUT_SUMMARY}`,
    "",
    ...ABOUT_INTRO,
    "",
    "## 주요 페이지",
    "",
    ...PAGES.map(([name, path, desc]) => `- [${name}](${SITE_URL}${path}): ${desc}`),
    "",
    "## 자주 묻는 질문",
    "",
    ...FAQ.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
    "## 연락",
    "",
    `- 이메일: ${CONTACT_EMAIL}`,
    `- 공식 디스코드: ${DISCORD_INVITE_URL}`,
    `- 이용약관: ${SITE_URL}/terms`,
    `- 개인정보처리방침: ${SITE_URL}/privacy`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
