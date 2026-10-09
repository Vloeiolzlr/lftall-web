import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminMe } from "@/lib/api";

export const metadata = { title: "관리자 · LFTALL", robots: { index: false, follow: false } };

// /admin 아래 공통 셸 — 사이트 헤더·푸터 대신 왼쪽 사이드바를 씁니다.
// 접근 제한은 두 겹입니다: middleware(쿠키의 역할) → 여기서 GET /api/admin/me 실패 시 404.
// 관리자 주소가 있다는 사실도 숨기려고 403 대신 404 를 보여줍니다.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await getAdminMe(null).catch(() => null);
  if (!me) notFound();
  return <AdminShell me={me}>{children}</AdminShell>;
}
