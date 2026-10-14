import { ForgotForm } from "@/components/auth/PasswordForms";

export const metadata = { title: "비밀번호 찾기 · LFTALL" };

// 로그인 화면 "비밀번호를 잊으셨나요?" 에서 옴 (lftall-api #69). 로그인 전에 열립니다.
export default function ForgotPage() {
  return <ForgotForm />;
}
