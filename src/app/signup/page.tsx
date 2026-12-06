import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth/AuthShell";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("metaSignup") };
}

// 이미 로그인한 상태로 오면 AuthShell 이 ?next= 또는 첫 화면으로 보냅니다
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = (await searchParams).next;
  return <AuthShell mode="signup" next={Array.isArray(next) ? next[0] : next} />;
}
