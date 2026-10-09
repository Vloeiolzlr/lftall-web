import { notFound } from "next/navigation";
import { PostingDetail } from "@/components/postings/PostingDetail";
import { postings as postingsApi, USE_MOCK } from "@/lib/api";
import { mockPostings } from "@/lib/mock-data";
import { mockPostingDetail } from "@/lib/mock-posting-detail";
import { EMPTY_FILTERS, pickSimilar } from "@/lib/postings";
import { JobPosting, JobPostingDetail } from "@/lib/types";

export const metadata = { title: "공고 상세 · LFTALL" };

// 목업: 상세 목업이 있는 공고는 그 값을, 나머지는 목록 항목으로 상세 모양을 채웁니다.
function mockDetail(id: string): JobPostingDetail | null {
  if (id === mockPostingDetail.postingId) return mockPostingDetail;
  const p = mockPostings.find((x) => x.postingId === id);
  if (!p) return null;
  return {
    ...p,
    org: { ...p.org, gameTitles: [p.gameTitle], region: p.region },
    sections: p.description ? [{ heading: "상세 설명", body: p.description }] : [],
    views: 0,
    otherPostings: mockPostings
      .filter((o) => o.org.orgId === p.org.orgId && o.postingId !== p.postingId)
      .slice(0, 3),
  } as JobPostingDetail;
}

export default async function PostingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let posting: JobPostingDetail | null;
  let similar: JobPosting[] = [];

  if (USE_MOCK) {
    posting = mockDetail(id);
    if (posting) similar = pickSimilar(mockPostings, posting);
  } else {
    try {
      posting = await postingsApi.get(id);
    } catch {
      posting = null;
    }
    if (posting) {
      // TODO: 서버에 excludeOrg · limit 파라미터가 생기면 그쪽으로 넘기고 pickSimilar 는 정렬만 맡깁니다
      try {
        const page = await postingsApi.list(
          { ...EMPTY_FILTERS, kind: posting.kind ?? "PLAYER", game: posting.gameTitle },
          0,
          12
        );
        similar = pickSimilar(page.content, posting);
      } catch {
        similar = [];
      }
    }
  }

  if (!posting) notFound();

  return (
    <>
      <PostingDetail posting={posting} similar={similar} />
    </>
  );
}
