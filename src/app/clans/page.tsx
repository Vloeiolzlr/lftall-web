import { ClanList } from "@/components/clans/ClanList";
import { getClanList } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "클랜 찾기 — 오버워치 2 · 발로란트 · 롤 클랜 · LFTALL",
  description: "오버워치 2(옵치) · 발로란트(발로) · 리그 오브 레전드(롤) 클랜을 게임 · 서버 · 클랜대전 순위로 찾아보세요. 클랜 만들기와 클랜원 모집은 무료예요.",
  path: "/clans",
});

export default async function ClanListPage() {
  const clans = await getClanList();
  return (
    <>
      <ClanList clans={clans} />
    </>
  );
}
