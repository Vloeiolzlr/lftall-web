import { TournamentAdminTabs, TournamentsAdminBoard } from "@/components/admin/TournamentsAdminBoard";
import { TournamentTipsAdminBoard } from "@/components/admin/TournamentTipsAdminBoard";
import { ADMIN_TOURNAMENT_TABS, AdminTournamentTab } from "@/lib/admin-tournaments";
import { adminTournaments } from "@/lib/api";

export const metadata = { title: "대회 관리 · 관리자 · LFTALL" };

// /admin/tournaments?status=EDITED 처럼 탭을 골라 들어올 수 있어요 (대시보드 · 알림 「확인하기」는 승인 대기)
// status=TIPS 는 「공유된 대회」 — 회원이 링크만 남긴 대회 (#125, 서버 #150)
export default async function AdminTournamentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  if (status === "TIPS") {
    const tips = await adminTournaments.tips(null, "OPEN");
    return (
      <AdminTournamentsMain>
        <div className="grid gap-4">
          <TournamentAdminTabs current="TIPS" />
          <TournamentTipsAdminBoard initial={tips} />
        </div>
      </AdminTournamentsMain>
    );
  }
  const tab = ADMIN_TOURNAMENT_TABS.some(([v]) => v === status) ? (status as AdminTournamentTab) : "PENDING";
  const items = await adminTournaments.list(null, tab);
  return (
    <AdminTournamentsMain>
      <TournamentsAdminBoard key={tab} tab={tab} initial={items} />
    </AdminTournamentsMain>
  );
}

// 다른 관리 화면(공고 관리 등)과 같은 바깥 여백 · 최대 너비
function AdminTournamentsMain({ children }: { children: React.ReactNode }) {
  return <main className="w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-7 sm:pt-6">{children}</main>;
}
