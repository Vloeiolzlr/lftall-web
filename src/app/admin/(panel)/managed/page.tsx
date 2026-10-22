import { ManagedBoard } from "@/components/admin/ManagedBoard";
import { getManagedOrgs } from "@/lib/api";

export const metadata = { title: "대신 올리기 · 관리자 · LFTALL" };

// 대신 올리기 (lftall-api #110) — 가입하지 않은 팀의 구단 · 공고를 운영자가 대신 만들어요 (팀 허락 필수)
export default async function AdminManagedPage() {
  const items = await getManagedOrgs(null);
  return <ManagedBoard initial={items} />;
}
