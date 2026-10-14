import { MembersBoard } from "@/components/admin/MembersBoard";
import { MemberFilter } from "@/lib/admin-members";
import { getMembers } from "@/lib/api";

export const metadata = { title: "회원 관리 · 관리자 · LFTALL" };

const FILTERS: MemberFilter[] = ["ALL", "ACTIVE", "SUSPENDED", "EXPIRING", "WITHDRAWING"];

// /admin/members?status=EXPIRING — 대시보드 "정지 만료 예정" 카드에서 들어오면 오늘 해제 예정만 걸러 보여줍니다
export default async function AdminMembersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const filter = FILTERS.includes(status as MemberFilter) ? (status as MemberFilter) : "ALL";
  const items = await getMembers(null);
  return <MembersBoard initial={items} initialFilter={filter} />;
}
