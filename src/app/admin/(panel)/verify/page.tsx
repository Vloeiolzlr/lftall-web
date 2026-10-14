import { VerifyBoard } from "@/components/admin/VerifyBoard";
import { getVerifications } from "@/lib/api";

export const metadata = { title: "구단 인증 심사 · 관리자 · LFTALL" };

// /admin/verify?org=o7 — 대시보드 대기열의 "심사" 버튼으로 들어오면 해당 구단을 바로 엽니다
export default async function AdminVerifyPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const { org } = await searchParams;
  const items = await getVerifications(null);
  return <VerifyBoard initial={items} focusOrg={org} />;
}
