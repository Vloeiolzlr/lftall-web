import { ResetForm } from "@/components/auth/PasswordForms";

export const metadata = { title: "새 비밀번호 · LFTALL" };

// 비밀번호 찾기 메일 링크 {WEB_URL}/reset?token=… 가 여는 화면 (lftall-api #69). 링크는 30분 · 1회용
export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const token = (await searchParams).token;
  return <ResetForm token={(Array.isArray(token) ? token[0] : token) ?? ""} />;
}
