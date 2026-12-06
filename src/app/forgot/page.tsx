import { getTranslations } from "next-intl/server";
import { ForgotForm } from "@/components/auth/PasswordForms";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("metaForgot") };
}

// 로그인 화면 "비밀번호를 잊으셨나요?" 에서 옴 (lftall-api #69). 로그인 전에 열립니다.
export default function ForgotPage() {
  return <ForgotForm />;
}
