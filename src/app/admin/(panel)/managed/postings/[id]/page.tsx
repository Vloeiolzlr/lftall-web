import Link from "next/link";
import { notFound } from "next/navigation";
import { PostingEditor } from "@/components/postings/PostingEditor";
import { ApiError, getManagedPosting } from "@/lib/api";

export const metadata = { title: "대신 올린 공고 수정 · 관리자 · LFTALL" };

// 대신 올리기 (lftall-api #110) — GET /api/admin/managed-postings/{id} (일반 구단 공고 · 넘겨준 공고는 404)
export default async function AdminManagedPostingEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { posting, permissionNote } = await getManagedPosting(null, id).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
      <nav className="mb-[18px] flex items-center gap-2 text-[13px] text-dim">
        <Link href="/admin/managed" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
          대신 올리기
        </Link>
        <span>›</span>
        <span className="text-ink">공고 수정</span>
      </nav>
      <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">대신 올린 공고 수정</h1>
      <p className="mb-6 mt-1.5 text-[15px] leading-relaxed text-dim">{posting.org.name} · 저장하면 처리 기록에 남고 공고에 바로 반영돼요.</p>
      <PostingEditor posting={posting} managed={{ permissionNote }} />
    </main>
  );
}
