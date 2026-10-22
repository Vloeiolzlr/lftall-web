import Link from "next/link";
import { ManagedClanForm } from "@/components/admin/ManagedClanForm";

export const metadata = { title: "클랜 대신 만들기 · 관리자 · LFTALL" };

// 대신 올리기 · 클랜 (lftall-api #112) — 가입하지 않은 클랜을 만들어요. 클랜에게 허락받은 경우만
export default function AdminManagedClanNewPage() {
  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-7 sm:px-6">
      <nav className="mb-[18px] flex items-center gap-2 text-[13px] text-dim">
        <Link href="/admin/managed?tab=clans" className="text-dim transition-colors duration-200 ease-lfall hover:text-accent">
          대신 올리기
        </Link>
        <span>›</span>
        <span className="text-ink">클랜 대신 만들기</span>
      </nav>
      <h1 className="text-[26px] font-extrabold tracking-tighter text-ink sm:text-[32px]">클랜 대신 만들기</h1>
      <p className="mb-6 mt-1.5 text-[15px] leading-relaxed text-dim">
        클랜에게 허락받은 경우만 만들어요. 클랜 페이지에 &quot;운영자 등록&quot; 배지가 붙고, 가입은 클랜의 가입 링크로 받아요.
      </p>
      <ManagedClanForm />
    </main>
  );
}
