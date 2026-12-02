import { TournamentsAdminBoard } from "@/components/admin/TournamentsAdminBoard";
import { ADMIN_TOURNAMENT_TABS, AdminTournamentTab } from "@/lib/admin-tournaments";
import { adminTournaments } from "@/lib/api";

export const metadata = { title: "대회 관리 · 관리자 · LFTALL" };

// /admin/tournaments?status=EDITED 처럼 탭을 골라 들어올 수 있어요 (대시보드 · 알림 「확인하기」는 승인 대기)
export default async function AdminTournamentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const tab = ADMIN_TOURNAMENT_TABS.some(([v]) => v === status) ? (status as AdminTournamentTab) : "PENDING";
  const items = await adminTournaments.list(null, tab);
  return <TournamentsAdminBoard key={tab} tab={tab} initial={items} />;
}
