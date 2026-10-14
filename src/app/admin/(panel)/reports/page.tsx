import { ReportsBoard } from "@/components/admin/ReportsBoard";
import { getReports } from "@/lib/api";

export const metadata = { title: "신고 처리 · 관리자 · LFTALL" };

// /admin/reports?id=r1 — 대시보드 신고 대기열의 "검토" 버튼으로 들어오면 해당 신고를 바로 엽니다
export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const items = await getReports(null);
  return <ReportsBoard initial={items} focusId={id} />;
}
