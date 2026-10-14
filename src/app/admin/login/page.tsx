import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { USE_MOCK, getAdminMe } from "@/lib/api";

export const metadata = { title: "관리자 로그인 · LFTALL" };

// 관리자 로그인 — 비밀번호 → 인증 앱 코드(2단계 인증). 처음이면 인증 앱 등록부터.
// 이미 관리자로 로그인돼 있으면 바로 대시보드로 보냅니다.
export default async function AdminLoginPage() {
  if (!USE_MOCK) {
    const me = await getAdminMe(null).catch(() => null);
    if (me) redirect("/admin");
  }
  return <AdminLoginForm />;
}
