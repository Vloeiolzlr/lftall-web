import { AdminInviteForm } from "@/components/admin/AdminInviteForm";

export const metadata = { title: "관리자 초대 수락 · LFTALL" };

// 초대 메일 링크 {WEB_URL}/admin/invite?token=… 가 여는 화면 (lftall-api #51). 로그인 전에 열립니다.
// 비밀번호만 정하고, 2단계 인증(인증 앱 등록)은 다음 관리자 로그인에서 합니다.
export default async function AdminInvitePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const token = (await searchParams).token;
  return <AdminInviteForm token={(Array.isArray(token) ? token[0] : token) ?? ""} />;
}
