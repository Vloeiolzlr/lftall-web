import { PostingsAdminBoard } from "@/components/admin/PostingsAdminBoard";
import { PostingFilter } from "@/lib/admin-postings";
import { getAdminPostings } from "@/lib/api";

export const metadata = { title: "공고 관리 · 관리자 · LFTALL" };

const FILTERS: PostingFilter[] = ["ALL", "OPEN", "REPORTED", "OVERDUE", "CLOSED", "HIDDEN"];

// /admin/postings?status=REPORTED 처럼 필터를 걸어 들어올 수 있습니다
export default async function AdminPostingsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const filter = FILTERS.includes(status as PostingFilter) ? (status as PostingFilter) : "ALL";
  const items = await getAdminPostings(null);
  return <PostingsAdminBoard initial={items} initialFilter={filter} />;
}
