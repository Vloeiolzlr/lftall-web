import Link from "next/link";
import { notFound } from "next/navigation";
import { ManagedClanForm } from "@/components/admin/ManagedClanForm";
import { getManagedClans } from "@/lib/api";

export const metadata = { title: "대신 만든 클랜 수정 · 관리자 · LFTALL" };

// 대신 올리기 · 클랜 (lftall-api #112) — 대신 만든 클랜 정보 수정. 한 건 조회 API 가 없어서 목록에서 찾아요 (없으면 404)
export default async function AdminManagedClanEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = (await getManagedClans(null)).find((m) => m.clan.clanId === id);
  if (!found) notFound();
  const c = found.clan;
  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
      <nav className="mb-[18px] flex items-center gap-2 text-[13px] text-dim">
        <Link href="/admin/managed?tab=clans" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
          대신 올리기
        </Link>
        <span>›</span>
        <span className="text-ink">
          [{c.tag}] {c.name} 수정
        </span>
      </nav>
      <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">대신 만든 클랜 수정</h1>
      <p className="mb-6 mt-1.5 text-[15px] leading-relaxed text-dim">저장하면 처리 기록에 남고, 클랜 페이지와 모집 글에 바로 반영돼요.</p>
      <ManagedClanForm
        clanId={id}
        initial={{
          name: c.name,
          tag: c.tag,
          intro: c.intro,
          divisions: (c.divisions ?? [{ game: c.game, server: c.server }]).map((d) => ({ game: d.game, server: d.server })),
          externalJoinUrl: c.externalJoinUrl ?? "",
          logoUrl: c.logoUrl ?? "",
        }}
      />
    </main>
  );
}
