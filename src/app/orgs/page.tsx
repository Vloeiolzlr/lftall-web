import { OrgsBrowser } from "@/components/orgs/OrgsBrowser";
import { ORG_PAGE_SIZE, orgFiltersFromSearchParams } from "@/lib/orgs";
import { orgs as orgsApi } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "구단 찾기 — 오버워치 2 · 발로란트 · 롤 프로팀 · 아마추어 팀 · LFTALL",
  description: "선수를 찾는 오버워치 2 · 발로란트 · 리그 오브 레전드 프로팀 · 아마추어 팀 목록. 인증 구단과 진행 중인 공고를 확인하세요.",
  path: "/orgs",
});

// 필터의 단일 소스는 URL 쿼리스트링입니다 (?game= · ?level= · ?q=).
// 첫 20곳은 서버에서 받아 그리고, 필터 변경 · 더 보기는 화면에서 GET /api/orgs 를 다시 부릅니다.
export default async function OrgsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = orgFiltersFromSearchParams(await searchParams);
  // 서버가 꺼져 있어도 화면은 열리게 — 빈 목록 + 오류 문구
  const first = await orgsApi
    .list(filters, 0, ORG_PAGE_SIZE)
    .then((page) => ({ page, failed: false }))
    .catch(() => ({ page: { content: [], page: 0, size: ORG_PAGE_SIZE, totalElements: 0 }, failed: true }));
  return <OrgsBrowser initialPage={first.page} initialFilters={filters} initialFailed={first.failed} />;
}
