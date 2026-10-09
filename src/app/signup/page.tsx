import { AuthShell } from "@/components/auth/AuthShell";

export const metadata = { title: "회원가입 · LFTALL" };

export default function SignupPage() {
  return <AuthShell mode="signup" />;
}
