import { AuthShell } from "@/components/auth/AuthShell";

export const metadata = { title: "로그인 · LFTALL" };

export default function LoginPage() {
  return <AuthShell mode="login" />;
}
