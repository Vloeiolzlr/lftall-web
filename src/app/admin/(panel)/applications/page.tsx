import { AdminApplicationsBoard } from "@/components/admin/AdminApplications";

export const metadata = { title: "지원 관리 · 관리자 · LFTALL" };

// 전체 지원 목록 (#163, 서버 lftall-api #177) — 모든 관리자
export default function AdminApplicationsPage() {
  return (
    <main className="w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-7 sm:pt-6">
      <AdminApplicationsBoard />
    </main>
  );
}
