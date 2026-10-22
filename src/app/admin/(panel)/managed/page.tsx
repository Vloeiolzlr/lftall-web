import { ManagedBoard } from "@/components/admin/ManagedBoard";
import { ManagedClanBoard, ManagedTabs } from "@/components/admin/ManagedClanBoard";
import { getManagedClans, getManagedOrgs } from "@/lib/api";

export const metadata = { title: "대신 올리기 · 관리자 · LFTALL" };

// 대신 올리기 — 가입하지 않은 팀 · 클랜의 공고 · 모집 글을 운영자가 대신 만들어요 (허락 필수)
// 구단 탭 (lftall-api #110) · 클랜 탭 ?tab=clans (lftall-api #112)
export default async function AdminManagedPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  if (tab === "clans") {
    const clans = await getManagedClans(null);
    return (
      <ManagedBoard initial={[]} tabs={<ManagedTabs active="clans" />}>
        <ManagedClanBoard initial={clans} />
      </ManagedBoard>
    );
  }
  const items = await getManagedOrgs(null);
  return <ManagedBoard initial={items} tabs={<ManagedTabs active="orgs" />} />;
}
