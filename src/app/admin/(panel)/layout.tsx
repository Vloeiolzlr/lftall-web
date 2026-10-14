import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminMe } from "@/lib/api";

// 관리 화면 공통 셸 — 사이트 헤더·푸터 대신 왼쪽 사이드바를 씁니다.
// 접근 제한은 두 겹입니다: middleware(쿠키의 역할) → 여기서 GET /api/admin/me 실패 시 404.
// 관리자 주소가 있다는 사실도 숨기려고 403 대신 404 를 보여줍니다.
// (로그인 · 초대 수락 화면은 이 폴더 밖이라 이 확인을 거치지 않습니다)
export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const me = await getAdminMe(null).catch(() => null);
  if (!me) notFound();
  return <AdminShell me={me}>{children}</AdminShell>;
}
