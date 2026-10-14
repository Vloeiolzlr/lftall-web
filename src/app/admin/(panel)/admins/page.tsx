import { AdminsBoard } from "@/components/admin/AdminsBoard";
import { getAdminAccounts } from "@/lib/api";

export const metadata = { title: "관리자 계정 · 관리자 · LFTALL" };

// 최고관리자 전용 — 운영자가 주소로 들어오면 AdminShell 이 "권한 없음"을 보여줍니다 (서버도 403)
export default async function AdminAccountsPage() {
  const accounts = await getAdminAccounts(null);
  return <AdminsBoard initial={accounts} />;
}
