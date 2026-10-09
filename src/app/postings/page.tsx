import { PostingsBrowser } from "@/components/postings/PostingsBrowser";
import { postings as postingsApi, USE_MOCK } from "@/lib/api";
import { RawSearchParams, filtersFromSearchParams, matchesExcept } from "@/lib/postings";
import { mockPostings } from "@/lib/mock-data";
import { JobPosting } from "@/lib/types";

export const metadata = { title: "구인공고 · LFTALL" };

// 필터의 단일 소스는 URL 쿼리스트링입니다.
// 서버가 붙으면 같은 파라미터가 그대로 GET /api/postings 로 넘어갑니다.
export default async function PostingsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const filters = filtersFromSearchParams(await searchParams);

  let items: JobPosting[];
  let total: number;
  let serverFiltered: boolean;
  let error: string | null = null;

  if (USE_MOCK) {
    items = mockPostings;
    total = mockPostings.filter(matchesExcept(filters)).length;
    serverFiltered = false; // 목업은 클라이언트에서 필터
  } else {
    try {
      const page = await postingsApi.list(filters);
      items = page.content;
      total = page.totalElements;
      serverFiltered = true;
    } catch (e) {
      items = [];
      total = 0;
      serverFiltered = true;
      error = e instanceof Error ? e.message : "공고를 불러오지 못했습니다.";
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
        error={error}
      />
    </>
  );
}
