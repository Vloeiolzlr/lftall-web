import { OrgsBrowser } from "@/components/orgs/OrgsBrowser";
import { ORG_PAGE_SIZE, orgFiltersFromSearchParams } from "@/lib/orgs";
import { orgs as orgsApi } from "@/lib/api";
import { pageMeta } from "@/lib/seo";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";

// 문구는 messages/*.json 의 "orgs" (L-2a 영어 버전, #135)
export async function generateMetadata() {
  const t = await getTranslations("orgs");
  return pageMeta({ title: t("metaTitle"), description: t("metaDescription"), path: "/orgs", locale: (await getLocale()) as Locale });
}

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
