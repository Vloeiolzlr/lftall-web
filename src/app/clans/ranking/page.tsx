import { ClanList } from "@/components/clans/ClanList";
import { getClanList } from "@/lib/api";

export const metadata = { title: "클랜 랭킹 · LFTALL" };

export default async function ClanRankingPage() {
  const clans = await getClanList();
  return <ClanList clans={clans} page="ranking" />;
}
