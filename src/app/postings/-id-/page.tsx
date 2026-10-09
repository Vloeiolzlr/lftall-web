import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { PostingDetail } from "@/components/postings/PostingDetail";
import { ApiError, USE_MOCK, postings as postingsApi } from "@/lib/api";
import { mockPostingDetail } from "@/lib/mock-posting-detail";
import { JobPostingDetail } from "@/lib/types";

export const metadata = { title: "공고 상세 · LFALL" };

export default async function PostingDetailPage({ params }: { params: { id: string } }) {
  let posting: JobPostingDetail;

  if (USE_MOCK) {
    posting = mockPostingDetail;
  } else {
    try {
      posting = await postingsApi.get(params.id);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }
  }

  // TODO: 세션의 role/orgId 로 소유자 여부 판정 (지금은 데모 스위치로 전환)
  return (
    <>
      <Header />
      <PostingDetail posting={posting} />
    </>
  );
}
