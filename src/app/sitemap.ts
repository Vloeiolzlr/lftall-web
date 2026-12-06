import type { MetadataRoute } from "next";
import { USE_MOCK, getClanList, getPublicNotices, getRecruits, orgs, players, postings, tournaments } from "@/lib/api";
import { GAME_PAGES } from "@/lib/game-pages";
import { EMPTY_ORG_FILTERS } from "@/lib/orgs";
import { EMPTY_FILTERS } from "@/lib/postings";
import { SITE_URL } from "@/lib/site";
import { languageAlternates } from "@/lib/seo";

// /sitemap.xml (8-7 SEO, #54) — 검색에 걸려도 되는 공개 화면만
// 상세 주소는 서버 목록에서 받아요. 요청 때마다 새로 만들고(api.ts 는 캐시 안 씀), 서버가 안 되면 그 목록만 빼고 냅니다.
export const dynamic = "force-dynamic";

// 게임별 소개 페이지 /games/{slug} 도 고정 화면으로 (8-11 #83)
const STATIC_PATHS = [
  "", "/postings", "/players", "/orgs", "/clans", "/clans/ranking", "/clans/recruit", "/tournaments", "/notices", "/about", "/terms", "/privacy",
  ...GAME_PAGES.map((p) => `/games/${p.slug}`),
];
const PAGE_SIZE = 50; // 서버 MAX_PAGE_SIZE
const MAX_PAGES = 20; // 목록 하나에 최대 1000개

/** 페이지를 끝까지 넘기며 모읍니다 */
async function allPages<T>(load: (page: number) => Promise<{ content: T[]; totalElements: number }>): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await load(page);
    out.push(...res.content);
    if (res.content.length < PAGE_SIZE || out.length >= res.totalElements) break;
  }
  return out;
}

/** 실패하면 빈 목록 — 사이트맵 하나 때문에 빌드가 깨지지 않게 */
async function safe<T>(load: () => Promise<T[]>): Promise<T[]> {
  try {
    return await load();
  } catch {
    return [];
  }
}

/** 주소 한 줄 — 영어 공개 뒤에는 영어판 주소도 같이 적어요 (hreflang, L-1 #133) */
function entry(path: string): MetadataRoute.Sitemap[number] {
  const langs = languageAlternates(path || "/");
  const abs = (p: string) => `${SITE_URL}${p === "/" ? "" : p}`;
  return {
    url: `${SITE_URL}${path}`,
    ...(langs ? { alternates: { languages: Object.fromEntries(Object.entries(langs).map(([k, v]) => [k, abs(v)])) } } : {}),
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed: MetadataRoute.Sitemap = STATIC_PATHS.map(entry);
  // 목업 모드는 가짜 주소라 고정 화면만
  if (USE_MOCK) return fixed;

  const [playerRows, playerPostings, staffPostings, orgRows, clans, recruits, notices, tournamentRows] = await Promise.all([
    // 선수 목록은 서버가 이미 "필수 항목을 채운 사람"만 줘요 — 덜 채운 프로필은 자연히 빠짐
    safe(() => players.list()),
    safe(() => allPages((page) => postings.list({ ...EMPTY_FILTERS, kind: "PLAYER" }, page, PAGE_SIZE))),
    safe(() => allPages((page) => postings.list({ ...EMPTY_FILTERS, kind: "STAFF" }, page, PAGE_SIZE))),
    safe(() => allPages((page) => orgs.list(EMPTY_ORG_FILTERS, page, PAGE_SIZE))),
    safe(() => getClanList()),
    safe(() => getRecruits()),
    safe(() => getPublicNotices()),
    // 대회 글은 서버가 승인 · 안 숨긴 것만 줘요 (#122)
    safe(() => allPages((page) => tournaments.list({ page, size: PAGE_SIZE }))),
  ]);

  const urls = [
    ...new Set(playerRows.map((p) => `/players/${p.playerId}`)), // 선수 · 스태프 두 줄인 사람은 한 번만
    ...[...playerPostings, ...staffPostings].map((p) => `/postings/${p.postingId}`),
    ...orgRows.map((o) => `/orgs/${o.orgId}`),
    ...clans.map((c) => `/clans/${c.clanId}`),
    ...recruits.map((r) => `/clans/recruit/${r.recruitId}`),
    ...notices.map((n) => `/notices/${n.noticeId}`),
    ...tournamentRows.map((t) => `/tournaments/${t.id}`),
  ];
  return [...fixed, ...urls.map(entry)];
}
