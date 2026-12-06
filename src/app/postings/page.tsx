import { PostingsBrowser } from "@/components/postings/PostingsBrowser";
import { getBanners, postings as postingsApi, USE_MOCK } from "@/lib/api";
import { PostingCounts, RawSearchParams, filtersFromSearchParams, matchesExcept } from "@/lib/postings";
import { mockPostings } from "@/lib/mock-data";
import { JobPosting } from "@/lib/types";
import { pageMeta } from "@/lib/seo";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";

// 문구는 messages/*.json 의 "postings" (L-2a 영어 버전, #135)
export async function generateMetadata() {
  const t = await getTranslations("postings");
  return pageMeta({ title: t("metaTitle"), description: t("metaDescription"), path: "/postings", locale: (await getLocale()) as Locale });
}

// 서버는 한 번에 50개까지 줍니다 (lftall-api MAX_PAGE_SIZE). 화면에 페이지 넘기기가 없어 첫 50개만 보여요.
const PAGE_SIZE = 50;

// 필터의 단일 소스는 URL 쿼리스트링입니다.
// 서버가 붙으면 같은 파라미터가 그대로 GET /api/postings 로 넘어갑니다.
export default async function PostingsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const filters = filtersFromSearchParams(await searchParams);
  // 목록 중간 배너 — 노출 중인 것 중 하나를 요청마다 골라요 (새로고침마다 바뀜)
  const listBanners = await getBanners("list");
  const listBanner = listBanners[Math.floor(Math.random() * listBanners.length)];

  let items: JobPosting[];
  let total: number;
  let serverFiltered: boolean;
  let serverCounts: PostingCounts | undefined;
  let error: string | null = null;

  if (USE_MOCK) {
    items = mockPostings;
    total = mockPostings.filter(matchesExcept(filters)).length;
    serverFiltered = false; // 목업은 클라이언트에서 필터
  } else {
    try {
      // 탭 건수: 그 탭을 눌렀을 때의 결과 수만 필요하니 size=1 로 totalElements 만 받습니다
      const count = (patch: Partial<typeof filters>) =>
        postingsApi.list({ ...filters, ...patch }, 0, 1).then((p) => p.totalElements);
      const otherKind = filters.kind === "PLAYER" ? "STAFF" : "PLAYER";
      const [page, other, pro, amateur] = await Promise.all([
        postingsApi.list(filters, 0, PAGE_SIZE),
        count({ kind: otherKind }),
        count({ level: "PRO" }),
        count({ level: "AMATEUR" }),
      ]);
      items = page.content;
      total = page.totalElements;
      serverFiltered = true;
      serverCounts = {
        kind: { [filters.kind]: total, [otherKind]: other } as PostingCounts["kind"],
        level: { all: pro + amateur, PRO: pro, AMATEUR: amateur },
      };
    } catch (e) {
      items = [];
      total = 0;
      serverFiltered = true;
      error = e instanceof Error ? e.message : (await getTranslations("postings"))("loadError");
    }
  }

  return (
    <>
      {/* 상단 띠 · 사이드바 · 목록은 필터 상태를 공유하므로 PostingsBrowser 가 함께 그립니다 */}
      <PostingsBrowser
        postings={items}
        total={total}
        initialFilters={filters}
        serverFiltered={serverFiltered}
        serverCounts={serverCounts}
        error={error}
        listBanner={listBanner}
      />
    </>
  );
}
