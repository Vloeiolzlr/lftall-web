import Link from "next/link";
import { notFound } from "next/navigation";
import { PostingForm } from "@/components/postings/PostingForm";
import { getManagedOrgs } from "@/lib/api";
import { EMPTY_MANAGED_EXTRA } from "@/lib/admin-managed";

export const metadata = { title: "공고 대신 올리기 · 관리자 · LFTALL" };

// 대신 올리기 (lftall-api #110) — 대신 만든 구단에 공고를 올려요. 지원 링크 · 허락 메모 필수, 연락처 없어도 됨
export default async function AdminManagedPostingNewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = (await getManagedOrgs(null)).find((m) => m.org.orgId === id);
  if (!found) notFound();
  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
      <nav className="mb-[18px] flex items-center gap-2 text-[13px] text-dim">
        <Link href="/admin/managed" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
          대신 올리기
        </Link>
        <span>›</span>
        <span className="text-ink">{found.org.name} 공고 올리기</span>
      </nav>
      <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">공고 대신 올리기</h1>
      <p className="mb-6 mt-1.5 text-[15px] leading-relaxed text-dim">
        팀이 올린 원문 내용 그대로 옮겨 주세요. 공고에 &quot;운영자 등록&quot; 배지와 &quot;지원하러 가기&quot; 버튼이 붙어요.
      </p>
      <PostingForm orgName={found.org.name} orgGames={found.org.gameTitles ?? [found.org.gameTitle]} managed={{ orgId: id, extra: EMPTY_MANAGED_EXTRA }} />
    </main>
  );
}
