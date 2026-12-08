import { VisitFlowBoard } from "@/components/admin/VisitFlowBoard";

export const metadata = { title: "방문 흐름 · 관리자 · LFTALL" };

// 방문자가 어느 화면으로 들어와 어디서 나가는지 (#161, 서버 lftall-api #173) — 모든 관리자
export default function AdminVisitsPage() {
  return (
    <main className="w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <VisitFlowBoard />
    </main>
  );
}
